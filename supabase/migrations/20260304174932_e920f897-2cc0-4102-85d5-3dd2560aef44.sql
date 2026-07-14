
-- AI Logs table for tracking all AI function calls
CREATE TABLE public.ai_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  function_name text NOT NULL,
  model text,
  tokens_in integer DEFAULT 0,
  tokens_out integer DEFAULT 0,
  duration_ms integer DEFAULT 0,
  status text NOT NULL DEFAULT 'success',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all ai_logs" ON public.ai_logs
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role can insert ai_logs" ON public.ai_logs
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- Feature Flags table
CREATE TABLE public.feature_flags (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text,
  enabled boolean NOT NULL DEFAULT true,
  category text NOT NULL DEFAULT 'core',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything with feature_flags" ON public.feature_flags
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can read feature_flags" ON public.feature_flags
  FOR SELECT TO authenticated
  USING (true);

-- Connector Settings table
CREATE TABLE public.connector_settings (
  id text PRIMARY KEY,
  name text NOT NULL,
  connector_type text NOT NULL DEFAULT 'api',
  enabled boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active',
  last_fetch timestamptz,
  job_count integer DEFAULT 0,
  rate_limit text DEFAULT '60/min',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.connector_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything with connector_settings" ON public.connector_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Seed default feature flags
INSERT INTO public.feature_flags (id, name, description, enabled, category) VALUES
  ('resume_upload', 'Resume Upload', 'Allow users to upload and parse resumes', true, 'core'),
  ('job_matching', 'Job Matching', 'AI-powered semantic job matching', true, 'core'),
  ('application_queue', 'Application Queue', 'Queued application review workflow', true, 'core'),
  ('resume_forge', 'Resume Forge', 'AI resume tailoring per job', true, 'ai'),
  ('cover_letters', 'Cover Letter Studio', 'AI cover letter generation', true, 'ai'),
  ('interview_prep', 'Interview Prep', 'AI interview simulator', true, 'ai'),
  ('skill_gap', 'Skill Gap Radar', 'Skill gap analysis', true, 'ai'),
  ('career_timeline', 'Career Timeline', 'Career path projection simulator', true, 'exclusive'),
  ('ghost_detector', 'Ghost Detector', 'Application ghost risk prediction', true, 'exclusive'),
  ('salary_negotiation', 'Salary War Room', 'AI negotiation coaching', true, 'exclusive'),
  ('network_intel', 'Network Intelligence', 'Hidden connection finder', true, 'exclusive'),
  ('dark_mode', 'Dark Mode', 'Dark theme support', true, 'experimental'),
  ('pwa_offline', 'PWA Offline', 'Offline-first capability', true, 'experimental'),
  ('auto_apply', 'Auto-Apply', 'One-click auto submission (beta)', false, 'experimental');

-- Seed default connector settings
INSERT INTO public.connector_settings (id, name, connector_type, enabled, status, rate_limit) VALUES
  ('remotive', 'Remotive', 'api', true, 'active', '60/min'),
  ('jobicy', 'Jobicy', 'api', true, 'active', '30/min'),
  ('arbeitnow', 'Arbeitnow', 'api', true, 'active', '60/min'),
  ('remoteok', 'RemoteOK', 'api', true, 'active', '60/min'),
  ('adzuna', 'Adzuna', 'api', false, 'disabled', '100/min'),
  ('reed', 'Reed', 'api', false, 'disabled', '25/min'),
  ('cheerio_scraper', 'Cheerio Scraper', 'scraper', true, 'active', '10/min');
