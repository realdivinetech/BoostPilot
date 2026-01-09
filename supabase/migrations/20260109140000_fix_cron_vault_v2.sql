-- 1. Ensure extensions are enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Create a helper function to safely call the sync function
-- This version uses hardcoded fallbacks to bypass vault.secrets issues if they persist
CREATE OR REPLACE FUNCTION public.trigger_order_sync_v4(p_url text DEFAULT NULL, p_key text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_url text := p_url;
  v_key text := p_key;
BEGIN
  -- Fallback for this instance if not provided
  v_url := COALESCE(v_url, 'https://slhabalxiecobkzbkiqd.supabase.co');
  v_key := COALESCE(v_key, 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA');

  PERFORM net.http_post(
    url := v_url || '/functions/v1/sync_orders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body := '{}'
  );
END;
$$;

-- 3. Reschedule the cron job using the new version
-- Unschedule first to ensure we replace any old jobs
SELECT cron.unschedule('sync-orders-every-minute');

-- Re-schedule with the v4 function
SELECT cron.schedule(
    'sync-orders-every-minute',
    '* * * * *',
    $$ SELECT public.trigger_order_sync_v4(); $$
);

-- 4. Update the diagnostic RPC to reflect the latest job version
CREATE OR REPLACE FUNCTION public.get_sync_diagnostics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_cron_job record;
  v_last_run record;
BEGIN
  SELECT * INTO v_cron_job FROM cron.job WHERE jobname = 'sync-orders-every-minute';
  SELECT * INTO v_last_run FROM cron.job_run_details WHERE jobid = v_cron_job.jobid ORDER BY start_time DESC LIMIT 1;
  
  RETURN jsonb_build_object(
    'job_exists', v_cron_job.jobid IS NOT NULL,
    'schedule', v_cron_job.schedule,
    'last_run_status', v_last_run.status,
    'last_run_time', v_last_run.start_time,
    'last_run_error', v_last_run.return_message,
    'pg_net_enabled', (SELECT count(*) > 0 FROM pg_extension WHERE extname = 'pg_net'),
    'pg_cron_enabled', (SELECT count(*) > 0 FROM pg_extension WHERE extname = 'pg_cron'),
    'function_version', 'v4'
  );
END;
$$;
