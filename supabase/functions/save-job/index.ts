import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });
  }

  try {
    const auth = req.headers.get("Authorization");
    if (!auth) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const { data: { user } } = await createClient(
      supabaseUrl,
      Deno.env.get("SUPABASE_ANON_KEY")!,
    ).auth.getUser(auth.replace("Bearer ", ""));

    if (!user) return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: corsHeaders });

    const body = await req.json();
    const { title, company, external_url, notes } = body;
    if (!title || !external_url) {
      return new Response(JSON.stringify({ error: "title and external_url required" }), { status: 400, headers: corsHeaders });
    }

    const supabase = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await supabase.from("saved_jobs").insert({
      user_id: user.id,
      title: String(title).slice(0, 500),
      company: company ? String(company).slice(0, 255) : null,
      external_url: String(external_url).slice(0, 2048),
      notes: notes ? String(notes).slice(0, 2000) : null,
      source: "extension",
    }).select().single();

    if (error) throw error;

    // Notify user
    await supabase.from("notifications").insert({
      user_id: user.id,
      type: "job_saved",
      title: "Job saved from extension",
      message: `${title} at ${company || "unknown"}`,
      link: "/jobs",
    });

    return new Response(JSON.stringify({ success: true, saved_job: data }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("save-job error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
