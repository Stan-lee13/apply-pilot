// Server-side proxy between the ApplyPilot frontend and the user's self-hosted
// LinkedIn Easy Apply worker. Keeps the worker URL + shared secret out of the
// browser, and validates the caller is the authenticated user.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { resolveUserId } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-user-id, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const userId = await resolveUserId(req);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let body: any = {};
  try { body = await req.json(); } catch { /* ignore */ }
  const action = String(body.action || "");

  const { data: conn } = await supabase
    .from("linkedin_connections")
    .select("worker_url, easy_apply_enabled, session_cookie_encrypted")
    .eq("user_id", userId)
    .maybeSingle();

  // capture_url returns the user-facing cookie-capture URL (no worker secret involved).
  if (action === "capture_url") {
    if (!conn?.worker_url) {
      return new Response(JSON.stringify({ error: "Worker URL not configured" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = crypto.randomUUID();
    const url = `${conn.worker_url.replace(/\/$/, "")}/cookie-capture?userId=${encodeURIComponent(userId)}&token=${token}`;
    return new Response(JSON.stringify({ url, token }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (!conn?.worker_url) {
    return new Response(JSON.stringify({ error: "LinkedIn worker not configured" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const shared = Deno.env.get("WORKER_SHARED_SECRET");
  if (!shared) {
    return new Response(JSON.stringify({ error: "WORKER_SHARED_SECRET not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (action === "health") {
    const r = await fetch(`${conn.worker_url.replace(/\/$/, "")}/health`).catch((e) => ({ ok: false, status: 0, text: async () => String(e) } as any));
    return new Response(JSON.stringify({ ok: (r as Response).ok, status: (r as Response).status }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (action === "save_cookie") {
    const encrypted = String(body.encrypted || "");
    if (!encrypted) {
      return new Response(JSON.stringify({ error: "encrypted cookie required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    await supabase.from("linkedin_connections").upsert({
      user_id: userId,
      session_cookie_encrypted: encrypted,
      easy_apply_enabled: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (action === "apply") {
    if (!conn.session_cookie_encrypted || !conn.easy_apply_enabled) {
      return new Response(JSON.stringify({ status: "error", error: "Easy Apply not enabled / no cookie" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const r = await fetch(`${conn.worker_url.replace(/\/$/, "")}/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${shared}` },
      body: JSON.stringify({
        userId,
        jobUrl: body.jobUrl,
        encryptedCookie: conn.session_cookie_encrypted,
        resumeUrl: body.resumeUrl,
        coverLetter: body.coverLetter,
        profile: body.profile || {},
      }),
    });
    const txt = await r.text();
    let data: any = null; try { data = JSON.parse(txt); } catch { data = { raw: txt }; }
    return new Response(JSON.stringify(data), {
      status: r.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ error: "Unknown action" }), {
    status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
