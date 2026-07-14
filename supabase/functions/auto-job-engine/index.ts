import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// Thin orchestrator: ensure jobs exist → run match-jobs → run generate-drafts.
// All matching/AI logic lives in those dedicated functions to avoid duplication.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function callFn(supabaseUrl: string, name: string, jwt: string, body: unknown) {
  const res = await fetch(`${supabaseUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${jwt}`,
    },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return { ok: res.ok, status: res.status, data };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const jwt = authHeader.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;

    // Step 1: Refresh job pool (cached internally for 6h)
    const fetchRes = await callFn(supabaseUrl, "fetch-jobs", jwt, {});
    console.log("fetch-jobs:", fetchRes.status, JSON.stringify(fetchRes.data));

    // Step 2: Score matches for this user
    const matchRes = await callFn(supabaseUrl, "match-jobs", jwt, {});
    if (!matchRes.ok) {
      return new Response(JSON.stringify({
        success: false,
        step: "match-jobs",
        error: matchRes.data?.error || "Matching failed",
      }), { status: matchRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Step 3: Generate drafts for top matches (up to 5)
    const draftRes = await callFn(supabaseUrl, "generate-drafts", jwt, { limit: 5 });
    // Drafts can return 400 if no matches yet — that's not fatal
    const draftsOk = draftRes.ok || draftRes.status === 400;

    return new Response(JSON.stringify({
      success: true,
      matches_found: matchRes.data?.matches_found || 0,
      top_score: matchRes.data?.top_score || 0,
      drafts_created: draftRes.data?.drafts_created || 0,
      drafts_message: draftRes.data?.message || draftRes.data?.error || null,
      message: `Found ${matchRes.data?.matches_found || 0} matches and created ${draftRes.data?.drafts_created || 0} drafts.`,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("auto-job-engine error:", error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : "Unknown error",
    }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
