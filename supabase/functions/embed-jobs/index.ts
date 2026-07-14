import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { embedText, buildJobEmbeddingText } from "../_shared/embed.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let limit = 50;
    try {
      const body = await req.json();
      if (typeof body.limit === "number") limit = Math.min(body.limit, 200);
    } catch { /* no body */ }

    const { data: jobs, error } = await supabase
      .from("jobs")
      .select("*")
      .is("embedding", null)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;

    let success = 0;
    for (const job of jobs || []) {
      const text = buildJobEmbeddingText(job);
      const embedding = await embedText(text, apiKey);
      if (!embedding) continue;
      const { error: upErr } = await supabase
        .from("jobs")
        .update({ embedding: embedding as any, embedded_at: new Date().toISOString() })
        .eq("id", job.id);
      if (!upErr) success++;
      await new Promise((r) => setTimeout(r, 100));
    }

    return new Response(
      JSON.stringify({ success: true, processed: jobs?.length || 0, embedded: success }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("embed-jobs error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
