// Per-user autonomous apply pipeline.
// Called by auto-apply-tick (cron) using the service role key with `x-user-id` header.
// Pipeline: refresh job pool → match → for top matches not yet applied:
//   tailor resume + cover letter (generate-drafts) → safety checks →
//   submit (or queue for review).
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { resolveUserId } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-user-id, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const COMPANY_COOLDOWN_DAYS = 14;

async function callFn(supabaseUrl: string, name: string, serviceKey: string, userId: string, body: unknown) {
  const res = await fetch(`${supabaseUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${serviceKey}`,
      "x-user-id": userId,
    },
    body: JSON.stringify(body ?? {}),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return { ok: res.ok, status: res.status, data };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  const userId = await resolveUserId(req);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Open a run record
  const { data: run } = await supabase
    .from("auto_apply_runs")
    .insert({ user_id: userId })
    .select()
    .single();
  const runId = run?.id as string | undefined;

  let applied = 0, queued = 0, skipped = 0;
  const details: any[] = [];

  try {
    // Profile + preferences
    const { data: profile } = await supabase
      .from("profiles").select("*").eq("user_id", userId).single();
    if (!profile) throw new Error("Profile not found");

    if (!profile.auto_apply_enabled) throw new Error("Auto-apply disabled");
    if (profile.auto_apply_paused_until && new Date(profile.auto_apply_paused_until) > new Date()) {
      throw new Error("Auto-apply paused");
    }

    const minScore: number = profile.auto_apply_min_score ?? 75;
    const trainingWheels: number = profile.training_wheels_remaining ?? 0;

    // 1) Refresh job pool (cached). fetch-jobs is callable without a user.
    await fetch(`${supabaseUrl}/functions/v1/fetch-jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${serviceKey}` },
      body: "{}",
    }).catch((e) => console.warn("fetch-jobs:", e));

    // 2) Match
    const matchRes = await callFn(supabaseUrl, "match-jobs", serviceKey, userId, {});
    if (!matchRes.ok) throw new Error(`match-jobs failed: ${matchRes.data?.error || matchRes.status}`);

    // 3) Pull top matches above threshold
    const { data: matches } = await supabase
      .from("job_matches")
      .select("job_id, match_score")
      .eq("user_id", userId)
      .gte("match_score", minScore)
      .order("match_score", { ascending: false })
      .limit(10);

    if (!matches || matches.length === 0) {
      details.push({ stage: "match", message: `No matches at score >= ${minScore}` });
    }

    // Daily cap from plans
    const { data: quota } = await supabase.rpc("get_user_quota", { _user_id: userId });
    const remaining = Math.max(0, (quota?.[0]?.applications_limit || 0) - (quota?.[0]?.applications_used || 0));

    let budget = remaining;
    for (const m of matches || []) {
      if (budget <= 0) { details.push({ stage: "cap", message: "Daily application cap reached" }); break; }

      const { data: job } = await supabase.from("jobs").select("*").eq("id", m.job_id).single();
      if (!job) { skipped++; continue; }

      // Skip if already applied/queued for this job
      const { data: existing } = await supabase
        .from("applications")
        .select("id, status")
        .eq("user_id", userId)
        .eq("job_id", m.job_id)
        .maybeSingle();
      if (existing) { skipped++; details.push({ job_id: m.job_id, skipped: "already_exists" }); continue; }

      // Company cooldown
      const { data: cooldown } = await supabase
        .from("company_cooldowns")
        .select("last_applied_at")
        .eq("user_id", userId)
        .eq("company", job.company)
        .maybeSingle();
      if (cooldown && (Date.now() - new Date(cooldown.last_applied_at).getTime()) < COMPANY_COOLDOWN_DAYS * 86400000) {
        skipped++; details.push({ job_id: m.job_id, skipped: "company_cooldown" }); continue;
      }

      // 4) Generate draft (tailored resume + cover letter)
      const draftRes = await callFn(supabaseUrl, "generate-drafts", serviceKey, userId, { limit: 1, job_id: m.job_id });
      if (!draftRes.ok) {
        skipped++; details.push({ job_id: m.job_id, skipped: "draft_failed", error: draftRes.data?.error });
        continue;
      }

      // Find the freshly created application
      const { data: app } = await supabase
        .from("applications")
        .select("id, confidence_level, answers")
        .eq("user_id", userId)
        .eq("job_id", m.job_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!app) { skipped++; continue; }

      // Safety: low confidence OR training-wheels mode → queue for review
      const conf = Number(app.confidence_level || 0);
      const inTrainingWheels = trainingWheels > 0;
      const lowConfidence = conf < 0.7;
      const queueForReview = lowConfidence || inTrainingWheels;

      if (queueForReview) {
        const reason = inTrainingWheels ? "training_wheels" : "low_confidence";
        await supabase.from("applications").update({
          status: "awaiting_user_review",
          queued_reason: reason,
          auto_match_score: m.match_score,
        }).eq("id", app.id);
        await supabase.from("notifications").insert({
          user_id: userId,
          type: "auto_apply_review",
          title: `Review needed: ${job.title} at ${job.company}`,
          message: inTrainingWheels
            ? "Training-wheels mode: approve to keep building trust."
            : "AI confidence is below the auto-submit threshold.",
          link: `/queue?tab=review&app=${app.id}`,
        });
        // NOTE: training_wheels_remaining is decremented on USER APPROVAL, not on queueing.
        queued++; budget--;
        details.push({ job_id: m.job_id, action: "queued_for_review", reason, confidence: conf });
        continue;
      }

      // 5) Submit
      const subRes = await callFn(supabaseUrl, "submit-application", serviceKey, userId, { application_id: app.id });
      if (subRes.ok) {
        await supabase.from("applications").update({ auto_match_score: m.match_score }).eq("id", app.id);
        await supabase.from("company_cooldowns").upsert(
          { user_id: userId, company: job.company, last_applied_at: new Date().toISOString() },
          { onConflict: "user_id,company" }
        );
        await supabase.from("notifications").insert({
          user_id: userId,
          type: "auto_apply_submitted",
          title: `Applied: ${job.title} at ${job.company}`,
          message: `Match score ${m.match_score}%. Auto-submitted on your behalf.`,
          link: `/applications`,
        });
        applied++; budget--;
        details.push({ job_id: m.job_id, action: "submitted", score: m.match_score });
      } else {
        // Submission failed — flip to awaiting review so user can intervene (no cooldown set)
        await supabase.from("applications").update({
          status: "awaiting_user_review",
          queued_reason: "submit_failed",
          auto_match_score: m.match_score,
        }).eq("id", app.id);
        await supabase.from("notifications").insert({
          user_id: userId,
          type: "auto_apply_review",
          title: `Submission failed: ${job.title} at ${job.company}`,
          message: "We couldn't auto-submit — please review and finish manually.",
          link: `/queue?tab=review&app=${app.id}`,
        });
        queued++;
        details.push({ job_id: m.job_id, action: "submit_failed_queued", error: subRes.data?.error });
      }
    }

    await supabase.from("profiles")
      .update({ last_auto_run_at: new Date().toISOString() })
      .eq("user_id", userId);

    // If nothing actionable happened, surface a helpful notification so the user knows the run completed.
    if (applied === 0 && queued === 0) {
      let title = "Auto-Apply ran — nothing new to apply to";
      let message = "Your daily job pool didn't include any new matches above your threshold. Lower it in Settings → Automation or broaden your preferences.";
      const matchStage = details.find((d) => d?.stage === "match");
      const allSkippedExisting = (details.length > 0 && details.every((d) => d?.skipped === "already_exists"));
      if (matchStage) {
        message = matchStage.message + ". Try lowering the minimum match score in Settings → Automation.";
      } else if (allSkippedExisting) {
        message = "All top matches were already in your applications. Run 'Find Jobs' to expand the pool.";
      } else if (details.some((d) => d?.stage === "cap")) {
        message = "You hit today's application cap. Upgrade to Pro for more, or wait for tomorrow's run.";
      }
      await supabase.from("notifications").insert({
        user_id: userId,
        type: "auto_apply_idle",
        title,
        message,
        link: "/settings?tab=automation",
      });
    }

    if (runId) {

      await supabase.from("auto_apply_runs").update({
        finished_at: new Date().toISOString(),
        applied_count: applied, queued_count: queued, skipped_count: skipped, details,
      }).eq("id", runId);
    }

    return new Response(JSON.stringify({ success: true, applied, queued, skipped, details }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("auto-apply-user error:", msg);
    if (runId) {
      await supabase.from("auto_apply_runs").update({
        finished_at: new Date().toISOString(),
        error: msg, applied_count: applied, queued_count: queued, skipped_count: skipped, details,
      }).eq("id", runId);
    }
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
