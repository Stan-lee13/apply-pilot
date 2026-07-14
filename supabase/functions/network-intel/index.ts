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
    const { company, job_title, user_background, user_skills } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const prompt = `You are a strategic networking intelligence analyst. Analyze a target company and role to uncover hidden networking opportunities.

Target Company: ${company}
Target Role: ${job_title}
User Background: ${user_background || "Not provided"}
User Skills: ${(user_skills || []).join(", ")}

Return JSON:
{
  "company_intel": {
    "culture_signals": [""], "recent_news": [""], "growth_stage": "",
    "hiring_velocity": "slow|moderate|fast|hypergrowth", "glassdoor_sentiment": ""
  },
  "networking_paths": [{
    "path_name": "", "difficulty": "easy|medium|hard", "effectiveness": 0,
    "steps": [""], "sample_message": "", "platform": "linkedin|twitter|email|event"
  }],
  "hidden_connections": [{
    "connection_type": "alumni|industry|shared_interest|mutual_connection",
    "description": "", "how_to_find": "", "approach_strategy": ""
  }],
  "insider_tips": [{ "tip": "", "source_type": "public|inferred", "impact": "low|medium|high" }],
  "outreach_templates": {
    "cold_email": "", "linkedin_connection": "",
    "informational_interview_request": "", "follow_up_after_application": ""
  },
  "timing_advice": { "best_day_to_reach_out": "", "best_time": "", "avoid": "" },
  "referral_probability": 0,
  "strategy_summary": ""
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
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      await logAI(supabaseUrl, serviceKey, null, 'network-intel', 'google/gemini-2.5-flash', 0, 0, Date.now() - startTime, 'error', err);
      throw new Error(`AI error: ${response.status}`);
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content || "{}";
    const tokensIn = aiData.usage?.prompt_tokens || 0;
    const tokensOut = aiData.usage?.completion_tokens || 0;

    let intel;
    try {
      let jsonStr = content;
      if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
      else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
      intel = JSON.parse(jsonStr.trim());
    } catch {
      intel = JSON.parse(content);
    }

    await logAI(supabaseUrl, serviceKey, null, 'network-intel', 'google/gemini-2.5-flash', tokensIn, tokensOut, Date.now() - startTime, 'success');

    return new Response(JSON.stringify({ success: true, intel }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Network intel error:", error);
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
