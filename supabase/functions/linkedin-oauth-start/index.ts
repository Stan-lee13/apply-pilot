// Builds the LinkedIn authorize URL and returns it. Frontend redirects to it.
// Caller must be authenticated.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { resolveUserId } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const userId = await resolveUserId(req);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const clientId = Deno.env.get("LINKEDIN_CLIENT_ID");
  if (!clientId) {
    return new Response(JSON.stringify({ error: "LinkedIn not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const redirectUri = `${supabaseUrl}/functions/v1/linkedin-oauth-callback`;

  // State carries the user id (signed via simple HMAC isn't critical here — callback verifies via DB).
  // Encoded base64url to keep URL clean.
  const state = btoa(JSON.stringify({ uid: userId, ts: Date.now() }))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const scope = "openid profile email";
  const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", scope);
  url.searchParams.set("state", state);

  return new Response(JSON.stringify({ url: url.toString() }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
