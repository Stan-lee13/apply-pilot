import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const startTime = Date.now();

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Missing authorization" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) return new Response(JSON.stringify({ error: "AI not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const jwt = authHeader.replace("Bearer ", "");
    const { data: { user } } = await createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!).auth.getUser(jwt);
    if (!user) return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const { action, job_id, answers, mode } = body;

    if (action === "generate") {
      const { data: job } = await supabase.from("jobs").select("*").eq("id", job_id).single();
      if (!job) return new Response(JSON.stringify({ error: "Job not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const { data: resume } = await supabase.from("resumes").select("*").eq("user_id", user.id).eq("is_primary", true).single();

      const interviewMode = mode || "practice";
      const questionCount = interviewMode === "rapid_fire" ? 10 : interviewMode === "panel" ? 8 : 6;

      const systemPrompt = `You are an expert interview coach. Generate realistic interview questions for the specified role.

Mode: ${interviewMode}
- practice: Mix of behavioral, technical, and role-specific questions
- rapid_fire: Quick-answer questions testing core knowledge
- panel: Questions from multiple interviewer perspectives (HR, technical lead, hiring manager)`;

      const userPrompt = `Generate ${questionCount} interview questions for:

Role: ${job.title} at ${job.company}
Description: ${job.description?.slice(0, 2000) || "N/A"}
Required Skills: ${job.required_skills?.join(", ") || "N/A"}
Candidate Skills: ${resume?.skills?.join(", ") || "N/A"}

Return JSON:
{
  "questions": [
    {
      "id": 1, "question": "...", "type": "behavioral|technical|role_specific|situational",
      "difficulty": "easy|medium|hard", "interviewer_perspective": "HR|Technical Lead|Hiring Manager",
      "tips": "Brief tip", "ideal_answer_points": ["key point 1", "key point 2"]
    }
  ],
  "company_research": {
    "key_facts": ["fact1"], "talking_points": ["point1"], "questions_to_ask": ["question1"]
  }
}`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        await logAI(supabaseUrl, supabaseServiceKey, user.id, 'interview-prep', 'google/gemini-3-flash-preview', 0, 0, Date.now() - startTime, 'error', err);
        if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (response.status === 402) return new Response(JSON.stringify({ error: "Credits needed" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error(`AI error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || "";
      const tokensIn = data.usage?.prompt_tokens || 0;
      const tokensOut = data.usage?.completion_tokens || 0;

      let parsed;
      try {
        let jsonStr = content;
        if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
        else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
        parsed = JSON.parse(jsonStr.trim());
      } catch {
        parsed = { questions: [], company_research: { key_facts: [], talking_points: [], questions_to_ask: [] } };
      }

      await logAI(supabaseUrl, supabaseServiceKey, user.id, 'interview-prep', 'google/gemini-3-flash-preview', tokensIn, tokensOut, Date.now() - startTime, 'success');

      return new Response(JSON.stringify({
        success: true, job: { id: job.id, title: job.title, company: job.company }, mode: interviewMode, ...parsed,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    } else if (action === "evaluate") {
      if (!answers || !Array.isArray(answers)) {
        return new Response(JSON.stringify({ error: "answers array required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const systemPrompt = `You are an expert interview coach. Evaluate interview answers using the STAR method. Be constructive and specific.`;

      const userPrompt = `Evaluate these interview answers:

${answers.map((a: any, i: number) => `Q${i + 1}: ${a.question}\nAnswer: ${a.answer}`).join("\n\n")}

Return JSON:
{
  "evaluations": [{ "question_id": 1, "score": 75, "clarity": 80, "impact": 70, "star_usage": 65, "specificity": 80, "feedback": "specific feedback", "improved_answer": "better version" }],
  "overall_score": 75, "overall_feedback": "summary", "strengths": ["strength1"], "areas_to_improve": ["area1"]
}`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        await logAI(supabaseUrl, supabaseServiceKey, user.id, 'interview-prep-eval', 'google/gemini-3-flash-preview', 0, 0, Date.now() - startTime, 'error', err);
        throw new Error(`AI error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || "";
      const tokensIn = data.usage?.prompt_tokens || 0;
      const tokensOut = data.usage?.completion_tokens || 0;

      let parsed;
      try {
        let jsonStr = content;
        if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
        else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
        parsed = JSON.parse(jsonStr.trim());
      } catch {
        parsed = { evaluations: [], overall_score: 0, overall_feedback: content, strengths: [], areas_to_improve: [] };
      }

      await logAI(supabaseUrl, supabaseServiceKey, user.id, 'interview-prep-eval', 'google/gemini-3-flash-preview', tokensIn, tokensOut, Date.now() - startTime, 'success');

      return new Response(JSON.stringify({ success: true, ...parsed }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Invalid action. Use 'generate' or 'evaluate'" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("interview-prep error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function logAI(supabaseUrl: string, serviceKey: string, userId: string | null, fnName: string, model: string, tokensIn: number, tokensOut: number, durationMs: number, status: string, error?: string) {
  try {
    await fetch(`${supabaseUrl}/rest/v1/ai_logs`, {
      method: 'POST',
      headers: { 'apikey': serviceKey, 'Authorization': `Bearer ${serviceKey}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify({ user_id: userId, function_name: fnName, model, tokens_in: tokensIn, tokens_out: tokensOut, duration_ms: durationMs, status, error: error || null }),
    });
  } catch (e) { console.error('Failed to log AI call:', e); }
}
