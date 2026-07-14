import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { resolveUserId } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const userId = await resolveUserId(req);
    if (!userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);


    // Parse request body
    const body = await req.json();
    const { application_id } = body;

    if (!application_id) {
      return new Response(
        JSON.stringify({ error: "application_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Processing submission for application: ${application_id}`);

    // Fetch the application with job details
    const { data: application, error: appError } = await supabase
      .from("applications")
      .select(`
        *,
        job:jobs(*)
      `)
      .eq("id", application_id)
      .eq("user_id", userId)
      .single();

    if (appError || !application) {
      return new Response(
        JSON.stringify({ error: "Application not found or access denied" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify application is in approved status
    if (application.status !== "approved") {
      return new Response(
        JSON.stringify({ 
          error: `Application must be approved before submission. Current status: ${application.status}`,
          current_status: application.status
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const job = application.job;

    // ── Adapter selection ──
    // 1) LinkedIn Easy Apply (Playwright worker) when fully configured.
    const applyUrl = job?.application_url as string | undefined;
    const isLinkedInJob = !!applyUrl && /linkedin\.com\/jobs\/view\//i.test(applyUrl);

    if (isLinkedInJob) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("linkedin_easy_apply_enabled, full_name, email, phone, country, years_of_experience")
        .eq("user_id", userId)
        .maybeSingle();
      const { data: conn } = await supabase
        .from("linkedin_connections")
        .select("easy_apply_enabled, session_cookie_encrypted, worker_url")
        .eq("user_id", userId)
        .maybeSingle();

      const canEasyApply =
        profile?.linkedin_easy_apply_enabled &&
        conn?.easy_apply_enabled &&
        conn?.session_cookie_encrypted &&
        conn?.worker_url;

      if (canEasyApply) {
        console.log(`Easy Apply via worker for app ${application_id}`);
        const proxyRes = await fetch(`${supabaseUrl}/functions/v1/linkedin-worker-proxy`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseServiceKey}`,
            "x-user-id": userId,
          },
          body: JSON.stringify({
            action: "apply",
            jobUrl: applyUrl,
            resumeUrl: application.tailored_resume_url,
            coverLetter: application.cover_letter,
            profile: {
              fullName: profile?.full_name,
              email: profile?.email,
              phone: profile?.phone,
              country: profile?.country,
              yearsOfExperience: profile?.years_of_experience,
              authorizedToWork: true,
              requiresSponsorship: false,
            },
          }),
        });
        const proxyData = await proxyRes.json().catch(() => ({}));

        if (proxyData?.status === "submitted") {
          await supabase.from("applications").update({
            status: "submitted",
            submitted_at: new Date().toISOString(),
            notes: (application.notes || "") + "\n\nSubmitted via LinkedIn Easy Apply (automation worker).",
          }).eq("id", application_id);
          return new Response(JSON.stringify({
            success: true, submission_type: "linkedin_easy_apply", application_id,
          }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (proxyData?.status === "needs_human") {
          await supabase.from("applications").update({
            status: "awaiting_user_review",
            queued_reason: "needs_human",
            unanswered_questions: proxyData.unansweredQuestions || [],
          }).eq("id", application_id);
          return new Response(JSON.stringify({
            success: false, submission_type: "linkedin_easy_apply", needs_human: true,
            unanswered_questions: proxyData.unansweredQuestions || [],
          }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        // worker error → fall through to assisted-apply so user still has a path
        console.warn(`Easy Apply worker error, falling back to assisted-apply: ${proxyData?.error}`);
      }
    }

    // 2) Assisted apply (existing behaviour)

    if (!applyUrl) {

      // Mark as submitted anyway - user will track manually
      const { error: updateError } = await supabase
        .from("applications")
        .update({
          status: "submitted",
          submitted_at: new Date().toISOString(),
          notes: application.notes 
            ? `${application.notes}\n\nSubmitted via manual tracking (no apply URL available)`
            : "Submitted via manual tracking (no apply URL available)",
        })
        .eq("id", application_id);

      if (updateError) {
        throw new Error(`Failed to update application: ${updateError.message}`);
      }

      return new Response(
        JSON.stringify({
          success: true,
          submission_type: "manual_tracking",
          message: "Application marked as submitted. No apply URL available - please track your submission manually.",
          application_id,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update application status
    const { error: updateError } = await supabase
      .from("applications")
      .update({
        status: "submitted",
        submitted_at: new Date().toISOString(),
        notes: application.notes 
          ? `${application.notes}\n\nSubmission initiated - Apply URL: ${applyUrl}`
          : `Submission initiated - Apply URL: ${applyUrl}`,
      })
      .eq("id", application_id);

    if (updateError) {
      throw new Error(`Failed to update application: ${updateError.message}`);
    }

    console.log(`Application ${application_id} marked as submitted`);

    return new Response(
      JSON.stringify({
        success: true,
        submission_type: "assisted_apply",
        apply_url: applyUrl,
        message: "Application submitted. Please complete the application at the provided URL.",
        application_id,
        job: {
          id: job.id,
          title: job.title,
          company: job.company,
        },
        cover_letter: application.cover_letter,
        answers: application.answers,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in submit-application function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
