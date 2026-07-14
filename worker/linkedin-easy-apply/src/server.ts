// Fastify server exposing the worker endpoints.
// All endpoints (except /health and /cookie-capture page) require
//   Authorization: Bearer ${WORKER_SHARED_SECRET}
import Fastify from "fastify";
import { z } from "zod";
import { runEasyApply } from "./apply.js";
import { encrypt, decrypt } from "./crypto.js";

const SHARED_SECRET = process.env.WORKER_SHARED_SECRET || "";
const PORT = Number(process.env.PORT || 8080);
const DAILY_CAP = Number(process.env.DAILY_CAP || 5);

if (!SHARED_SECRET) {
  console.warn("[server] WORKER_SHARED_SECRET not set — all auth checks will fail.");
}

// In-memory daily counter (best-effort; resets on restart). Pair with cron schedule.
const dailyCounts = new Map<string, { day: string; count: number }>();
function withinDailyCap(userId: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const cur = dailyCounts.get(userId);
  if (!cur || cur.day !== day) {
    dailyCounts.set(userId, { day, count: 0 });
    return true;
  }
  return cur.count < DAILY_CAP;
}
function bumpDailyCount(userId: string) {
  const day = new Date().toISOString().slice(0, 10);
  const cur = dailyCounts.get(userId) || { day, count: 0 };
  if (cur.day !== day) { cur.day = day; cur.count = 0; }
  cur.count += 1;
  dailyCounts.set(userId, cur);
}

const app = Fastify({ logger: true });

app.addHook("onRequest", async (req, reply) => {
  // Public routes
  if (req.url === "/health" || req.url?.startsWith("/cookie-capture")) return;
  const auth = req.headers["authorization"] || "";
  if (auth !== `Bearer ${SHARED_SECRET}`) {
    reply.code(401).send({ error: "Unauthorized" });
  }
});

app.get("/health", async () => ({ ok: true, version: "0.1.0" }));

// ───── Cookie capture ─────
// User opens /cookie-capture in a popup → manually logs into LinkedIn in a new
// tab → returns and pastes the li_at cookie value into the form below.
app.get("/cookie-capture", async (_req, reply) => {
  reply.type("text/html").send(`<!doctype html>
<html><head><meta charset="utf-8"><title>Connect LinkedIn — ApplyPilot</title>
<style>body{font:14px system-ui;padding:24px;max-width:560px;margin:auto}
input,textarea{width:100%;padding:8px;margin:6px 0;border:1px solid #ccc;border-radius:4px}
button{padding:10px 16px;background:#0a66c2;color:#fff;border:0;border-radius:4px;cursor:pointer}
.step{background:#f4f6f8;padding:12px;border-radius:6px;margin:12px 0}</style></head>
<body>
<h2>Connect LinkedIn for Easy Apply</h2>
<div class="step"><b>Step 1.</b> <a href="https://www.linkedin.com/login" target="_blank">Open LinkedIn</a> in a new tab and log in normally.</div>
<div class="step"><b>Step 2.</b> Open DevTools (F12) → Application → Cookies → linkedin.com → copy the value of the <code>li_at</code> cookie.</div>
<div class="step"><b>Step 3.</b> Paste it here:</div>
<form id="f">
  <input name="userId" placeholder="Your ApplyPilot user ID (auto-filled by popup opener)" required>
  <input name="callbackToken" placeholder="One-time token (auto-filled)" required>
  <textarea name="cookie" rows="3" placeholder="Paste li_at value" required></textarea>
  <button>Encrypt & send</button>
</form>
<pre id="out"></pre>
<script>
  const params = new URLSearchParams(location.search);
  const f = document.getElementById('f');
  if (params.get('userId')) f.userId.value = params.get('userId');
  if (params.get('token')) f.callbackToken.value = params.get('token');
  f.onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(f));
    const r = await fetch('/cookie-submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    document.getElementById('out').textContent = JSON.stringify(j, null, 2);
    if (j.ok && window.opener) {
      window.opener.postMessage({ type: 'applypilot:linkedin-cookie', encrypted: j.encrypted }, '*');
      setTimeout(() => window.close(), 1500);
    }
  };
</script></body></html>`);
});

const cookieSubmitSchema = z.object({
  userId: z.string().min(1),
  callbackToken: z.string().min(8),
  cookie: z.string().min(20),
});
// Note: callbackToken is validated by the caller (linkedin-worker-proxy) on the
// way back via postMessage — we don't store it here; this endpoint just encrypts.
app.post("/cookie-submit", async (req, reply) => {
  const parsed = cookieSubmitSchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ ok: false, error: parsed.error.flatten() });
  try {
    const encrypted = encrypt(parsed.data.cookie.trim());
    return { ok: true, encrypted };
  } catch (e: any) {
    return reply.code(500).send({ ok: false, error: e?.message });
  }
});

// ───── Apply ─────
const applySchema = z.object({
  userId: z.string().min(1),
  jobUrl: z.string().url(),
  encryptedCookie: z.string().min(20),
  resumeUrl: z.string().url().optional(),
  coverLetter: z.string().optional(),
  profile: z.object({
    fullName: z.string().optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    country: z.string().optional(),
    requiresSponsorship: z.boolean().optional(),
    authorizedToWork: z.boolean().optional(),
    yearsOfExperience: z.number().optional(),
  }),
});

app.post("/apply", async (req, reply) => {
  const parsed = applySchema.safeParse(req.body);
  if (!parsed.success) return reply.code(400).send({ status: "error", error: parsed.error.flatten() });
  const { userId, jobUrl, encryptedCookie, resumeUrl, coverLetter, profile } = parsed.data;

  if (!withinDailyCap(userId)) {
    return { status: "needs_human", unansweredQuestions: [], reason: `Daily cap of ${DAILY_CAP} reached` };
  }

  let sessionCookie: string;
  try {
    sessionCookie = decrypt(encryptedCookie);
  } catch (e: any) {
    return reply.code(400).send({ status: "error", error: `cookie decrypt failed: ${e?.message}` });
  }

  const result = await runEasyApply({ jobUrl, sessionCookie, resumeUrl, coverLetter, profile });
  if (result.status === "submitted") bumpDailyCount(userId);
  return result;
});

app.listen({ port: PORT, host: "0.0.0.0" })
  .then(() => app.log.info(`worker listening on :${PORT}`))
  .catch((e) => { app.log.error(e); process.exit(1); });
