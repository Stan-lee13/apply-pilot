
-- Ensure cron extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove existing schedule if present
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'auto-apply-every-5h') THEN
    PERFORM cron.unschedule('auto-apply-every-5h');
  END IF;
END $$;

SELECT cron.schedule(
  'auto-apply-every-5h',
  '0 */5 * * *',
  $$
  SELECT net.http_post(
    url := 'https://dlcsfvyjclanosghxycq.supabase.co/functions/v1/auto-apply-tick',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRsY3NmdnlqY2xhbm9zZ2h4eWNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzAxMDA4NzMsImV4cCI6MjA4NTY3Njg3M30.hhf3DNavm_Z04VgdVIbXlErWKUJYVE6e8rqBzV4nj7g"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
