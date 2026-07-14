
-- Phase 2 autonomous: review reasons, LinkedIn easy-apply fields
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS queued_reason text,
  ADD COLUMN IF NOT EXISTS unanswered_questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS auto_match_score integer;

ALTER TABLE public.linkedin_connections
  ADD COLUMN IF NOT EXISTS session_cookie_encrypted text,
  ADD COLUMN IF NOT EXISTS easy_apply_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS worker_url text;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS linkedin_easy_apply_enabled boolean NOT NULL DEFAULT false;

-- Allow users to insert/update their own linkedin_connections row (was missing)
DROP POLICY IF EXISTS "Users insert own linkedin_connection" ON public.linkedin_connections;
CREATE POLICY "Users insert own linkedin_connection"
  ON public.linkedin_connections FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own linkedin_connection" ON public.linkedin_connections;
CREATE POLICY "Users update own linkedin_connection"
  ON public.linkedin_connections FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users view own linkedin_connection" ON public.linkedin_connections;
CREATE POLICY "Users view own linkedin_connection"
  ON public.linkedin_connections FOR SELECT
  USING (auth.uid() = user_id);

-- Index to speed review queries
CREATE INDEX IF NOT EXISTS applications_user_status_idx
  ON public.applications (user_id, status);
