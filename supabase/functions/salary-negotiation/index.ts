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
    const { job_title, company, location, current_salary, desired_salary, years_experience, skills, scenario } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const scenarioPrompts: Record<string, string> = {
      initial_offer: "The user just received an initial offer and wants to negotiate higher.",
      counter_offer: "The user needs to make a counter-offer after the company's initial proposal.",
      competing_offers: "The user has competing offers and wants to leverage them.",
      promotion: "The user is negotiating a promotion/raise at their current company.",
      practice: "General practice session - simulate a full negotiation dialogue.",
    };

    const prompt = `You are an elite salary negotiation coach. Provide tactical negotiation advice.

Role: ${job_title}
Company: ${company || "Not specified"}
Location: ${location || "Not specified"}
Current Salary: ${current_salary || "Not disclosed"}
Desired Salary: ${desired_salary || "Not specified"}
Experience: ${years_experience || "Unknown"} years
Key Skills: ${(skills || []).join(", ")}
Scenario: ${scenarioPrompts[scenario] || scenarioPrompts.practice}

Return JSON:
{
  "market_analysis": {
    "estimated_range_low": 0, "estimated_range_high": 0, "median": 0,
    "your_position": "below_market|at_market|above_market", "leverage_rating": 0
  },
  "negotiation_script": [{ "phase": "", "what_to_say": "", "tone": "", "tip": "" }],
  "counter_offer_template": "",
  "power_moves": [{ "move": "", "when_to_use": "", "risk_level": "low|medium|high" }],
  "common_traps": [{ "trap": "", "how_to_handle": "" }],
  "non_salary_levers": [{ "benefit": "", "typical_value": "", "negotiation_tip": "" }],
  "walk_away_signals": [""],
  "confidence_boosters": [""],
  "final_recommendation": ""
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
      await logAI(supabaseUrl, serviceKey, null, 'salary-negotiation', 'google/gemini-2.5-flash', 0, 0, Date.now() - startTime, 'error', err);
      throw new Error(`AI error: ${response.status}`);
    }

    const aiData = await response.json();
    const content = aiData.choices?.[0]?.message?.content || "{}";
    const tokensIn = aiData.usage?.prompt_tokens || 0;
    const tokensOut = aiData.usage?.completion_tokens || 0;

    let strategy;
    try {
      let jsonStr = content;
      if (content.includes("```json")) jsonStr = content.split("```json")[1].split("```")[0];
      else if (content.includes("```")) jsonStr = content.split("```")[1].split("```")[0];
      strategy = JSON.parse(jsonStr.trim());
    } catch {
      strategy = JSON.parse(content);
    }

    await logAI(supabaseUrl, serviceKey, null, 'salary-negotiation', 'google/gemini-2.5-flash', tokensIn, tokensOut, Date.now() - startTime, 'success');

    return new Response(JSON.stringify({ success: true, strategy }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Salary negotiation error:", error);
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
