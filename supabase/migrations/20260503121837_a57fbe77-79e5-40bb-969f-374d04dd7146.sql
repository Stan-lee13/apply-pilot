
-- =======================
-- ROUND 2-5 MEGA MIGRATION
-- =======================

-- 1. Enable pgvector for semantic matching
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Embeddings columns on jobs and resumes (Gemini text-embedding-004 = 768 dims)
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS embedding vector(768);
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS embedded_at timestamptz;
ALTER TABLE public.resumes ADD COLUMN IF NOT EXISTS embedding vector(768);
ALTER TABLE public.resumes ADD COLUMN IF NOT EXISTS embedded_at timestamptz;

CREATE INDEX IF NOT EXISTS jobs_embedding_idx ON public.jobs USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- Cosine similarity helper (returns 0..100)
CREATE OR REPLACE FUNCTION public.match_jobs_semantic(
  _user_embedding vector(768),
  _limit int DEFAULT 100
)
RETURNS TABLE (
  job_id uuid,
  similarity_score int
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT
    j.id AS job_id,
    GREATEST(0, LEAST(100, ROUND((1 - (j.embedding <=> _user_embedding)) * 100)::int)) AS similarity_score
  FROM public.jobs j
  WHERE j.embedding IS NOT NULL
  ORDER BY j.embedding <=> _user_embedding
  LIMIT _limit;
$$;

-- 3. Plans / quotas (no Stripe yet, manual tier mgmt by admin)
CREATE TABLE IF NOT EXISTS public.plans (
  id text PRIMARY KEY,
  name text NOT NULL,
  price_cents int NOT NULL DEFAULT 0,
  ai_calls_per_day int NOT NULL DEFAULT 10,
  applications_per_day int NOT NULL DEFAULT 5,
  job_matches_per_day int NOT NULL DEFAULT 20,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read plans" ON public.plans FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage plans" ON public.plans FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

INSERT INTO public.plans (id, name, price_cents, ai_calls_per_day, applications_per_day, job_matches_per_day, features) VALUES
  ('free', 'Free', 0, 10, 5, 20, '{"ads":true,"priority":false}'::jsonb),
  ('pro', 'Pro', 100, 500, 100, 500, '{"ads":false,"priority":true,"advanced_tailoring":true}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Quota checking function
CREATE OR REPLACE FUNCTION public.get_user_quota(_user_id uuid)
RETURNS TABLE (
  tier text,
  ai_calls_used int,
  ai_calls_limit int,
  applications_used int,
  applications_limit int
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.subscription_tier::text AS tier,
    (SELECT COUNT(*)::int FROM public.ai_logs WHERE user_id = _user_id AND created_at > now() - interval '1 day') AS ai_calls_used,
    pl.ai_calls_per_day AS ai_calls_limit,
    (SELECT COUNT(*)::int FROM public.applications WHERE user_id = _user_id AND created_at > now() - interval '1 day') AS applications_used,
    pl.applications_per_day AS applications_limit
  FROM public.profiles p
  LEFT JOIN public.plans pl ON pl.id = p.subscription_tier::text
  WHERE p.user_id = _user_id;
$$;

CREATE OR REPLACE FUNCTION public.check_quota(_user_id uuid, _kind text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  q record;
BEGIN
  SELECT * INTO q FROM public.get_user_quota(_user_id);
  IF q IS NULL THEN RETURN false; END IF;
  IF _kind = 'ai' THEN RETURN q.ai_calls_used < q.ai_calls_limit; END IF;
  IF _kind = 'application' THEN RETURN q.applications_used < q.applications_limit; END IF;
  RETURN true;
END;
$$;

-- 4. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  message text,
  link text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications(user_id, created_at DESC);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own notifications" ON public.notifications FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Service inserts notifications" ON public.notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins view all notifications" ON public.notifications FOR SELECT USING (has_role(auth.uid(),'admin'));

-- 5. Referrals
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  referred_user_id uuid,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own referrals" ON public.referrals FOR SELECT USING (auth.uid() = referrer_id);
CREATE POLICY "Users create own referrals" ON public.referrals FOR INSERT WITH CHECK (auth.uid() = referrer_id);
CREATE POLICY "Anyone can lookup by code" ON public.referrals FOR SELECT USING (true);
CREATE POLICY "Admins manage referrals" ON public.referrals FOR ALL USING (has_role(auth.uid(),'admin'));

-- 6. Public profiles (SEO)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS public_slug text UNIQUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS headline text;

CREATE POLICY "Public profiles viewable by anyone" ON public.profiles FOR SELECT USING (is_public = true);

-- 7. Saved jobs / bookmarks (for chrome ext)
CREATE TABLE IF NOT EXISTS public.saved_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  job_id uuid,
  external_url text,
  title text,
  company text,
  notes text,
  source text DEFAULT 'web',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own saved_jobs" ON public.saved_jobs FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
