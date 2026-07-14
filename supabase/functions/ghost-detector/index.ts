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
    let body: any = {};
    try { body = await req.json(); } catch { /* ignore */ }
    const { job_title, company, job_description, posted_at } = body || {};

    if (typeof job_title !== "string" || !job_title.trim() || typeof company !== "string" || !company.trim()) {
      return new Response(
        JSON.stringify({ success: false, error: "job_title and company are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const prompt = `You are an application ghost risk analyst. Analyze a job posting and predict the likelihood of the applicant being "ghosted" (never hearing back).

Job Title: ${job_title}
Company: ${company}
Posted Date: ${posted_at || "Unknown"}
Description excerpt: ${(job_description || "").slice(0, 2000)}

Return ONLY a valid JSON object, no prose, no markdown fences. Schema:
{
  "ghost_risk_score": 0-100,
  "risk_level": "low|medium|high|critical",
  "red_flags": [{ "flag": "", "severity": "low|medium|high", "explanation": "" }],
  "green_flags": [{ "flag": "", "explanation": "" }],
  "estimated_response_days": 0,
  "follow_up_strategy": {
    "optimal_follow_up_day": 0,
    "email_template": "",
    "linkedin_approach": ""
  },
  "company_responsiveness_estimate": "",
  "recommendation": ""
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      await logAI(supabaseUrl, serviceKey, null, 'ghost-detector', 'google/gemini-2.5-flash', 0, 0, Date.now() - startTime, 'error', err);
      throw new Error(`AI error: ${response.status}`);
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content || "{}";
    const tokensIn = aiData.usage?.prompt_tokens || 0;
    const tokensOut = aiData.usage?.completion_tokens || 0;

    let analysis;
    try {
      let jsonStr = content;
      if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
      else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
      // Extract first {...} block as last-resort fallback
      const m = jsonStr.match(/\{[\s\S]*\}/);
      analysis = JSON.parse((m ? m[0] : jsonStr).trim());
    } catch (e) {
      await logAI(supabaseUrl, serviceKey, null, 'ghost-detector', 'google/gemini-2.5-flash', tokensIn, tokensOut, Date.now() - startTime, 'error', `parse: ${String(e)} :: ${content.slice(0, 200)}`);
      return new Response(
        JSON.stringify({ success: false, error: "AI returned non-JSON response. Please try again." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await logAI(supabaseUrl, serviceKey, null, 'ghost-detector', 'google/gemini-2.5-flash', tokensIn, tokensOut, Date.now() - startTime, 'success');

    return new Response(JSON.stringify({ success: true, analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Ghost detector error:", error);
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
