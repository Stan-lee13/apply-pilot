
-- 1. FK + cascade for ai_logs
ALTER TABLE public.ai_logs
  ADD CONSTRAINT ai_logs_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. error_logs table for production observability
CREATE TABLE public.error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  function_name text NOT NULL,
  error_message text NOT NULL,
  error_stack text,
  context jsonb DEFAULT '{}'::jsonb,
  severity text NOT NULL DEFAULT 'error',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view all error_logs"
  ON public.error_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service can insert error_logs"
  ON public.error_logs FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE INDEX idx_error_logs_created ON public.error_logs (created_at DESC);
CREATE INDEX idx_error_logs_function ON public.error_logs (function_name);

-- 3. Job fingerprint for fuzzy dedup across sources
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS fingerprint text;

CREATE INDEX IF NOT EXISTS idx_jobs_fingerprint ON public.jobs (fingerprint);

-- Backfill fingerprints for existing rows (lowercased title|company)
UPDATE public.jobs
SET fingerprint = lower(regexp_replace(title, '\s+', ' ', 'g')) || '|' || lower(regexp_replace(company, '\s+', ' ', 'g'))
WHERE fingerprint IS NULL;
