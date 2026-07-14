// Cron-driven dispatcher. Runs every ~5h via pg_cron.
// Selects users with auto_apply_enabled=true whose last_auto_run_at is stale,
// and fans out to auto-apply-user in small batches.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
};

const BATCH_SIZE = 5;
const STALE_HOURS = 4;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  // Eligible users
  const staleCutoff = new Date(Date.now() - STALE_HOURS * 3600 * 1000).toISOString();
  const { data: users, error } = await supabase
    .from("profiles")
    .select("user_id, last_auto_run_at, auto_apply_paused_until")
    .eq("auto_apply_enabled", true)
    .or(`last_auto_run_at.is.null,last_auto_run_at.lt.${staleCutoff}`)
    .limit(50);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const now = Date.now();
  const eligible = (users || []).filter((u) =>
    !u.auto_apply_paused_until || new Date(u.auto_apply_paused_until).getTime() < now
  );

  console.log(`auto-apply-tick: ${eligible.length} eligible users`);

  const results: any[] = [];
  for (let i = 0; i < eligible.length; i += BATCH_SIZE) {
    const batch = eligible.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.allSettled(batch.map(async (u) => {
      const res = await fetch(`${supabaseUrl}/functions/v1/auto-apply-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${serviceKey}`,
          "x-user-id": u.user_id,
        },
        body: "{}",
      });
      const data = await res.json().catch(() => ({}));
      return { user_id: u.user_id, ok: res.ok, ...data };
    }));
    for (const r of batchResults) {
      results.push(r.status === "fulfilled" ? r.value : { error: String(r.reason) });
    }
  }

  return new Response(JSON.stringify({ success: true, processed: results.length, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
