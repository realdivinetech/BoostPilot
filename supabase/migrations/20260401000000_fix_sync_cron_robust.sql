
-- Migration: Robust Order Sync Cron Fix
-- Date: 2026-04-01

-- 1. Ensure extensions are enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 2. Create a more robust trigger function
CREATE OR REPLACE FUNCTION public.trigger_order_sync_v5()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  -- 1. Try to get from vault.decrypted_secrets (standard Supabase)
  BEGIN
    SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL';
    SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
  EXCEPTION WHEN OTHERS THEN
    v_url := NULL;
    v_key := NULL;
  END;

  -- 2. Fallback to instance-specific values if vault is not accessible
  -- These match the instance slhabalxiecobkzbkiqd
  v_url := COALESCE(v_url, 'https://slhabalxiecobkzbkiqd.supabase.co');
  v_key := COALESCE(v_key, 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA');

  IF v_url IS NOT NULL AND v_key IS NOT NULL THEN
    PERFORM net.http_post(
      url := v_url || '/functions/v1/sync_orders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || v_key,
        'x-supabase-cron', 'true'
      ),
      body := '{}'
    );
  END IF;
END;
$$;

-- 3. Reschedule the cron job
SELECT cron.unschedule('sync-orders-every-minute');

SELECT cron.schedule(
    'sync-orders-every-minute',
    '* * * * *',
    $$ SELECT public.trigger_order_sync_v5(); $$
);

-- 4. Update diagnostics to reflect v5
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
    'function_version', 'v5'
  );
END;
$$;
