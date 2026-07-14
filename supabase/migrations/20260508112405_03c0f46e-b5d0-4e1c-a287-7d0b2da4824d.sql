
-- Profiles: automation settings
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auto_apply_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS auto_apply_min_score integer NOT NULL DEFAULT 75,
  ADD COLUMN IF NOT EXISTS auto_apply_paused_until timestamptz,
  ADD COLUMN IF NOT EXISTS auto_apply_strict_filters boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS last_auto_run_at timestamptz,
  ADD COLUMN IF NOT EXISTS training_wheels_remaining integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS blacklist_companies text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS blacklist_keywords text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS linkedin_connected_at timestamptz;

-- Add awaiting_user_review status if not present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum WHERE enumlabel = 'awaiting_user_review'
      AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'application_status')
  ) THEN
    ALTER TYPE public.application_status ADD VALUE 'awaiting_user_review';
  END IF;
END $$;

-- auto_apply_runs
CREATE TABLE IF NOT EXISTS public.auto_apply_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  applied_count integer NOT NULL DEFAULT 0,
  queued_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  error text,
  details jsonb NOT NULL DEFAULT '[]'::jsonb
);
ALTER TABLE public.auto_apply_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own auto_apply_runs" ON public.auto_apply_runs
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins view all auto_apply_runs" ON public.auto_apply_runs
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));
CREATE INDEX IF NOT EXISTS auto_apply_runs_user_started_idx
  ON public.auto_apply_runs(user_id, started_at DESC);

-- company_cooldowns
CREATE TABLE IF NOT EXISTS public.company_cooldowns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  company text NOT NULL,
  last_applied_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, company)
);
ALTER TABLE public.company_cooldowns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own cooldowns" ON public.company_cooldowns
  FOR SELECT USING (auth.uid() = user_id);

-- linkedin_connections (tokens never exposed to client)
CREATE TABLE IF NOT EXISTS public.linkedin_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  access_token text NOT NULL,
  refresh_token text,
  expires_at timestamptz,
  scope text,
  profile_urn text,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.linkedin_connections ENABLE ROW LEVEL SECURITY;
-- No SELECT policy for users — tokens only readable by service role.
-- Provide a "connection exists" check via profiles.linkedin_connected_at instead.
CREATE POLICY "Admins view linkedin_connections" ON public.linkedin_connections
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users delete own linkedin_connection" ON public.linkedin_connections
  FOR DELETE USING (auth.uid() = user_id);
