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
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) {
      return new Response(JSON.stringify({ error: "AI service not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const jwt = authHeader.replace("Bearer ", "");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const { data: { user }, error: userError } = await createClient(supabaseUrl, supabaseAnonKey).auth.getUser(jwt);
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { job_id, resume_id, tone } = await req.json();
    if (!job_id) {
      return new Response(JSON.stringify({ error: "job_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const [jobRes, resumeRes, profileRes] = await Promise.all([
      supabase.from("jobs").select("*").eq("id", job_id).single(),
      resume_id
        ? supabase.from("resumes").select("*").eq("id", resume_id).single()
        : supabase.from("resumes").select("*").eq("user_id", user.id).eq("is_primary", true).single(),
      supabase.from("profiles").select("*").eq("user_id", user.id).single(),
    ]);

    const job = jobRes.data;
    const resume = resumeRes.data;
    const profile = profileRes.data;

    if (!job) return new Response(JSON.stringify({ error: "Job not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!resume) return new Response(JSON.stringify({ error: "Resume not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const toneStyle = tone || "professional";

    const systemPrompt = `You are an expert resume writer and ATS optimization specialist. You tailor resumes to specific job descriptions while maintaining honesty.

Rules:
- Never fabricate experience, skills, or qualifications
- Reorder and rephrase existing content to match job requirements
- Use keywords from the job description naturally
- Strengthen bullet points with action verbs and metrics
- Keep formatting clean and ATS-friendly
- Output tone: ${toneStyle}`;

    const userPrompt = `Tailor this resume for the following job:

JOB:
Title: ${job.title}
Company: ${job.company}
Description: ${job.description?.slice(0, 3000) || "Not provided"}
Required Skills: ${job.required_skills?.join(", ") || "Not specified"}
Experience Required: ${job.required_experience_years || "Not specified"} years

CANDIDATE:
Name: ${profile?.full_name || "Candidate"}
Email: ${profile?.email || ""}
Phone: ${profile?.phone || ""}
Location: ${profile?.address || profile?.country || ""}
Years of Experience: ${profile?.years_of_experience || "Not specified"}

RESUME DATA:
Skills: ${resume.skills?.join(", ") || "Not parsed"}
Tools: ${resume.tools?.join(", ") || "Not parsed"}
Work History: ${JSON.stringify(resume.work_history || [])}
Education: ${JSON.stringify(resume.education || [])}
Raw Text: ${resume.raw_text?.slice(0, 2000) || "Not available"}

Return JSON:
{
  "tailored_summary": "2-3 sentence professional summary tailored to this role",
  "tailored_skills": ["skill1", "skill2", ...],
  "tailored_experience": [{"title": "...", "company": "...", "duration": "...", "bullets": ["..."]}],
  "tailored_education": [{"degree": "...", "school": "...", "year": "..."}],
  "ats_score": 85,
  "ats_keywords_matched": ["keyword1", "keyword2"],
  "ats_keywords_missing": ["keyword3"],
  "improvement_suggestions": ["suggestion1", "suggestion2"],
  "bullet_strength_scores": [{"original": "...", "improved": "...", "score_before": 60, "score_after": 90}]
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      await logAI(supabaseUrl, supabaseServiceKey, user.id, 'tailor-resume', 'google/gemini-3-flash-preview', 0, 0, Date.now() - startTime, 'error', err);
      if (response.status === 429) return new Response(JSON.stringify({ error: "Rate limited. Try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (response.status === 402) return new Response(JSON.stringify({ error: "AI credits needed." }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
      parsed = {
        tailored_summary: content.slice(0, 500),
        tailored_skills: resume.skills || [],
        tailored_experience: resume.work_history || [],
        tailored_education: resume.education || [],
        ats_score: 50,
        ats_keywords_matched: [],
        ats_keywords_missing: job.required_skills || [],
        improvement_suggestions: ["Review the AI-generated content"],
        bullet_strength_scores: [],
      };
    }

    await logAI(supabaseUrl, supabaseServiceKey, user.id, 'tailor-resume', 'google/gemini-3-flash-preview', tokensIn, tokensOut, Date.now() - startTime, 'success');

    return new Response(JSON.stringify({
      success: true,
      job: { id: job.id, title: job.title, company: job.company },
      resume_id: resume.id,
      ...parsed,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("tailor-resume error:", error);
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
