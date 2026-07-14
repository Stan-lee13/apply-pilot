// LinkedIn OAuth callback: exchanges code -> tokens, stores in linkedin_connections,
// pulls /v2/userinfo, merges into profiles, then redirects back to the app.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const APP_RETURN_PATH = "/settings?linkedin=connected";
const APP_RETURN_PATH_FAIL = "/settings?linkedin=error";

function getAppOrigin(req: Request): string {
  // The app origin is hard to detect server-side. We allow the start function to pass
  // an `app_origin` cookie via state; otherwise fall back to publicly known origin.
  // Simpler approach: use the Referer header (LinkedIn doesn't strip it) or default.
  const fallback = "https://applypilot-com.lovable.app";
  const referer = req.headers.get("referer");
  if (referer) {
    try { return new URL(referer).origin; } catch { /* ignore */ }
  }
  return fallback;
}

serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const appOrigin = getAppOrigin(req);

  if (error || !code || !state) {
    return Response.redirect(`${appOrigin}${APP_RETURN_PATH_FAIL}&reason=${encodeURIComponent(error || "missing_code")}`, 302);
  }

  // Decode state -> user id
  let userId: string | null = null;
  try {
    const decoded = JSON.parse(atob(state.replace(/-/g, "+").replace(/_/g, "/")));
    userId = decoded?.uid ?? null;
  } catch { /* ignore */ }
  if (!userId) {
    return Response.redirect(`${appOrigin}${APP_RETURN_PATH_FAIL}&reason=bad_state`, 302);
  }

  const clientId = Deno.env.get("LINKEDIN_CLIENT_ID");
  const clientSecret = Deno.env.get("LINKEDIN_CLIENT_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  if (!clientId || !clientSecret) {
    return Response.redirect(`${appOrigin}${APP_RETURN_PATH_FAIL}&reason=not_configured`, 302);
  }

  const redirectUri = `${supabaseUrl}/functions/v1/linkedin-oauth-callback`;

  // Exchange code for tokens
  const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    console.error("LinkedIn token exchange failed:", tokenJson);
    return Response.redirect(`${appOrigin}${APP_RETURN_PATH_FAIL}&reason=token_exchange`, 302);
  }

  const accessToken: string = tokenJson.access_token;
  const expiresAt = new Date(Date.now() + (tokenJson.expires_in ?? 3600) * 1000).toISOString();
  const refreshToken: string | null = tokenJson.refresh_token ?? null;
  const scope: string | null = tokenJson.scope ?? null;

  // Pull profile via OpenID userinfo
  const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const me = await meRes.json().catch(() => ({}));

  const supabase = createClient(supabaseUrl, serviceKey);

  // Upsert connection
  await supabase.from("linkedin_connections").upsert({
    user_id: userId,
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: expiresAt,
    scope,
    profile_urn: me?.sub ?? null,
    last_synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });

  // Light-touch profile merge — only fill empty fields
  const profileUpdate: Record<string, unknown> = {
    linkedin_connected_at: new Date().toISOString(),
  };
  const { data: existing } = await supabase
    .from("profiles").select("full_name, headline").eq("user_id", userId).maybeSingle();
  if (!existing?.full_name && me?.name) profileUpdate.full_name = me.name;
  if (!existing?.headline && me?.email) profileUpdate.headline = `LinkedIn member · ${me.email}`;
  await supabase.from("profiles").update(profileUpdate).eq("user_id", userId);

  return Response.redirect(`${appOrigin}${APP_RETURN_PATH}`, 302);
});
