import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    const { resume_skills, resume_experience, current_role, target_jobs } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const prompt = `You are a career trajectory analyst. Given a user's current profile, project their career over 1, 3, and 5 years across multiple possible paths.

Current Role: ${current_role || "Not specified"}
Skills: ${(resume_skills || []).join(", ")}
Years of Experience: ${resume_experience || "Unknown"}
Target Jobs They're Considering: ${JSON.stringify(target_jobs || [])}

Return a JSON object with this exact structure:
{
  "current_position": { "title": "", "estimated_salary": 0, "level": "" },
  "paths": [
    {
      "path_name": "Path name",
      "likelihood_percent": 0,
      "milestones": [
        { "year": 1, "title": "", "salary_estimate": 0, "key_skills_gained": [], "description": "" },
        { "year": 3, "title": "", "salary_estimate": 0, "key_skills_gained": [], "description": "" },
        { "year": 5, "title": "", "salary_estimate": 0, "key_skills_gained": [], "description": "" }
      ],
      "risks": [""],
      "accelerators": [""]
    }
  ],
  "industry_trends": [""],
  "recommended_path": "",
  "reasoning": ""
}

Generate 3 distinct career paths. Be specific with salary ranges and real job titles.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      await logAI(supabaseUrl, serviceKey, null, 'career-timeline', 'google/gemini-2.5-flash', 0, 0, Date.now() - startTime, 'error', err);
      throw new Error(`AI API error: ${response.status} - ${err}`);
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content || "{}";
    const tokensIn = aiData.usage?.prompt_tokens || 0;
    const tokensOut = aiData.usage?.completion_tokens || 0;

    let timeline;
    try {
      let jsonStr = content;
      if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
      else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
      timeline = JSON.parse(jsonStr.trim());
    } catch {
      timeline = JSON.parse(content);
    }

    await logAI(supabaseUrl, serviceKey, null, 'career-timeline', 'google/gemini-2.5-flash', tokensIn, tokensOut, Date.now() - startTime, 'success');

    return new Response(JSON.stringify({ success: true, timeline }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Career timeline error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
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
