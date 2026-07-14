// Shared auth helper: resolves the acting user for an edge function request.
// Accepts either:
//   - a real user JWT (Authorization: Bearer <user_jwt>), OR
//   - a service-role call (Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>)
//     with header `x-user-id: <uuid>` — used by internal orchestrators
//     (auto-apply-tick / auto-apply-user) to act on behalf of a user.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export async function resolveUserId(req: Request): Promise<string | null> {
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

  // Service-role call from internal orchestrator
  if (serviceKey && token === serviceKey) {
    const uid = req.headers.get("x-user-id");
    return uid && /^[0-9a-f-]{36}$/i.test(uid) ? uid : null;
  }

  // Normal user JWT
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const { data, error } = await createClient(url, anon).auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}
