## What's actually happening with autonomous apply

I pulled the last 5 `auto_apply_runs` rows. **No run has errored.** Every run finished cleanly with `applied=0` because:
- Half the runs report `"No matches at score >= 60"` — the match threshold is too aggressive for your current job pool.
- The other half report every candidate as `"already_exists"` — the same 2 jobs you already applied to keep being re-selected.

So "always failing" is really "always producing zero new applications, silently." The UI doesn't surface this, which is why it feels broken. Separately, **Jobs page showing onsite roles** is a different bug: `match-jobs` filters by `work_locations`, but the **Jobs page lists the raw `jobs` table** with no preference filter — that's why you see onsite roles even with `work_locations=['remote']`.

I'll fix the diagnosis + filtering first, then build the Playwright worker.

---

## Part A — Make autonomous apply actually work (and visible)

1. **Lower the default `auto_apply_min_score`** from 75 → 60, and expose a slider in Settings → Automation (40–90). The current default rejects most matches.
2. **`auto-apply-user`** — when a run produces 0 applications, write a friendly `notifications` row explaining why (no matches / all skipped / cap reached), with a deep link to `/queue?tab=review` or `/jobs`. Today it silently logs to `auto_apply_runs.details` and you never see it.
3. **Dashboard "Auto-Apply Status" card** — show last run time, last-run outcome (`Applied N, Queued N, Skipped N`), and the top reason for skips. Pulls from `auto_apply_runs`.
4. **Jobs page remote filter** — apply `job_preferences.work_locations` and `employment_types` as a default filter on the Jobs list (with a "Show all" toggle to override). This is the actual "onsite when I picked remote" complaint.
5. **`match-jobs`** — fix the location heuristic so jobs with `work_location IS NULL` are treated as "unknown, soft-penalize" instead of passing the hard filter silently. Also infer remote from title/description when `work_location` is null (already a real pattern in our adapters).

---

## Part B — LinkedIn Easy Apply Playwright worker

LinkedIn has no public Easy Apply API. We'll run a separate Node service with headless Chromium. Edge functions can't host Playwright.

### Architecture

```text
Browser (user)
   │  1. Click "Connect LinkedIn for Easy Apply"
   ▼
[linkedin-worker-proxy] ── opens worker popup ──► [worker /cookie-capture]
                                                       │ user logs in
                                                       │ captures li_at
                                                       ▼
                              encrypted cookie ──► linkedin_connections.session_cookie_encrypted
─────────────────────────────────────────────────────────────────────────────
Cron: auto-apply-tick (5h)
   └─► auto-apply-user
          └─► submit-application
                 └─► adapter "linkedin_easy_apply" ──► [linkedin-worker-proxy]
                                                          └─► [worker /apply]
                                                                 ├─ launch Chromium
                                                                 ├─ set li_at cookie
                                                                 ├─ open job URL
                                                                 ├─ click Easy Apply
                                                                 ├─ fill steps
                                                                 └─ return result
```

### Deliverables

1. **`worker/linkedin-easy-apply/`** (new directory shipped in repo, deployed separately by user):
   - `Dockerfile` (Node 20 + Playwright Chromium)
   - `package.json` with `playwright`, `fastify`, `zod`
   - `src/server.ts` — Fastify with `POST /apply`, `GET /cookie-capture`, `POST /cookie-submit`, `GET /health`, all gated by `Authorization: Bearer ${WORKER_SHARED_SECRET}`
   - `src/apply.ts` — Easy Apply flow with step heuristics (resume upload, phone, work-auth, sponsorship, common radios). Returns `{status: 'submitted' | 'needs_human', unanswered_questions?: string[]}`
   - `src/cookie-capture.ts` — tiny HTML page that opens linkedin.com in an iframe-style popup, polls for `li_at` after login, posts it back encrypted
   - `src/crypto.ts` — AES-GCM with `COOKIE_ENCRYPTION_KEY`
   - `README.md` — one-click Render deploy button + env var list

2. **`supabase/functions/linkedin-worker-proxy/index.ts`** — auth'd edge function that takes `{action: 'apply'|'capture_url', application_id?}`, looks up the user's `worker_url`, signs with `WORKER_SHARED_SECRET`, and proxies. Keeps the worker URL/secret server-side.

3. **`supabase/functions/submit-application/index.ts`** — add a `linkedin_easy_apply` adapter branch:
   - Triggered when `job.source = 'linkedin'` AND `job.application_url` matches `linkedin.com/jobs/view/...` AND `profiles.linkedin_easy_apply_enabled = true` AND `linkedin_connections.easy_apply_enabled = true` AND `session_cookie_encrypted` is set.
   - Calls `linkedin-worker-proxy`. On `submitted` → mark `submitted`, set cooldown. On `needs_human` → flip to `awaiting_user_review` with `queued_reason='needs_human'` and store `unanswered_questions`. On worker error → `awaiting_user_review` with `queued_reason='submit_failed'`.
   - Falls back to the existing `assisted_apply` branch when any precondition is missing.

4. **Migration** — `worker/linkedin-easy-apply/.env.example` + Supabase secrets prompt for `WORKER_SHARED_SECRET` and `COOKIE_ENCRYPTION_KEY` (32-byte hex). I'll request them via the secrets tool after the scaffold lands.

5. **UI — Settings → Automation → "LinkedIn Easy Apply" card**:
   - Status pill (Disconnected / Cookie expired / Active)
   - TOS warning modal on enable: "Experimental. LinkedIn may rate-limit or restrict your account."
   - "Capture session cookie" button (opens worker popup)
   - Worker URL field (user pastes their Render URL)
   - Test button → calls `linkedin-worker-proxy` with `action: 'health'`
   - Daily cap slider (default 5)

### Safety rails (worker-side)
- Max 1 job/user/minute, max 5/day (configurable)
- Randomized 30–90s delays between actions
- Real user agent + viewport
- Abort + return `needs_human` on any free-text question we don't have an answer for
- Hard kill switch: `linkedin_connections.easy_apply_enabled = false`

### What we're NOT doing
- No login automation (we capture the cookie via manual login — required by LinkedIn TOS realism)
- No CAPTCHA bypass — if Chromium hits one, abort and flip to `awaiting_user_review`
- No scraping of LinkedIn search results — we only act on jobs we already have via our other sources whose `application_url` is a `linkedin.com/jobs/view/...` page

---

## Order of execution

1. Part A (1–5) — small surgical changes, ships first so the daily runs immediately start producing visible activity.
2. Part B migration + DB columns (`session_cookie_encrypted`, `easy_apply_enabled`, `worker_url` already exist from prior migration — just verify).
3. `worker/linkedin-easy-apply/` scaffold (Dockerfile + Fastify + Playwright skeleton with a single test job submission).
4. `linkedin-worker-proxy` edge function.
5. `submit-application` adapter.
6. Settings → Automation UI card + cookie capture popup.
7. Request `WORKER_SHARED_SECRET` + `COOKIE_ENCRYPTION_KEY` secrets, give you the Render deploy button, and run a real end-to-end smoke against one LinkedIn job.

## What I need from you
Nothing yet. After step 3 I'll hand you the Render deploy button and the two secrets to add.
