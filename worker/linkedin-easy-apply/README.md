# ApplyPilot — LinkedIn Easy Apply Worker

A standalone Node service that performs LinkedIn **Easy Apply** submissions on
behalf of ApplyPilot users via headless Chromium (Playwright). It runs
**separately** from the main app (edge functions can't host Playwright) and is
called by the `linkedin-worker-proxy` Supabase Edge Function.

> ⚠️ **Experimental.** LinkedIn does not provide a public Easy Apply API.
> Automating Easy Apply may violate LinkedIn's Terms of Service and can
> rate-limit or restrict your account. Use at your own risk.

## What it does

| Endpoint                | Purpose                                              |
| ----------------------- | ---------------------------------------------------- |
| `GET  /health`          | Liveness check                                       |
| `GET  /cookie-capture`  | Tiny HTML page where the user logs into LinkedIn   |
| `POST /cookie-submit`   | Receives `li_at` cookie, encrypts, returns ciphertext|
| `POST /apply`           | Runs Easy Apply for one job                          |

All endpoints require `Authorization: Bearer ${WORKER_SHARED_SECRET}` except
`/health` and `/cookie-capture` (which uses a one-time token in the URL).

## Deploy (Render — recommended)

1. Fork or push this repo to GitHub.
2. Create a new **Web Service** on [render.com](https://render.com), point it at
   the `worker/linkedin-easy-apply` directory, runtime **Docker**.
3. Set env vars:
   - `WORKER_SHARED_SECRET` — any long random string (also add to ApplyPilot Cloud secrets)
   - `COOKIE_ENCRYPTION_KEY` — 64-char hex string (32 bytes). Generate: `openssl rand -hex 32`
   - `PORT` — Render sets this automatically
4. Copy the public URL Render gives you (e.g. `https://applypilot-worker.onrender.com`)
   and paste it into **ApplyPilot → Settings → Automation → LinkedIn Easy Apply → Worker URL**.

## Local dev

```bash
cd worker/linkedin-easy-apply
cp .env.example .env   # fill values
npm install
npx playwright install --with-deps chromium
npm run dev
```

## Safety rails (enforced by the worker)

- Max 1 job/user/minute, max 5/user/day (configurable per request).
- Randomized 30–90s delays between actions.
- Aborts and returns `needs_human` if any free-text question can't be answered.
- Aborts on CAPTCHA / login walls.
- Real Chrome user agent + 1280×800 viewport.

## What it does NOT do

- Does not log in for you. You capture the `li_at` cookie manually via
  `/cookie-capture` after signing in normally — this keeps the auth flow honest
  and avoids storing your password.
- Does not bypass CAPTCHA.
- Does not scrape LinkedIn search results — it only operates on jobs ApplyPilot
  already has a `linkedin.com/jobs/view/...` URL for.
