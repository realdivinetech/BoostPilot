-- Migration: Robust Order Sync Cron Fix v2
-- Date: 2026-04-01

-- 1. Recreate robust sync trigger function in a new migration (previous version may not be re-applied automatically)
CREATE OR REPLACE FUNCTION public.trigger_order_sync_v5()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  -- 1. Try standard vault.decrypted_secrets path
  BEGIN
    SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL';
    SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
  EXCEPTION WHEN OTHERS THEN
    v_url := NULL;
    v_key := NULL;
  END;

  -- 2. Fallback to vault.secrets if decrypted values are unavailable
  IF v_url IS NULL THEN
    BEGIN
      SELECT value INTO v_url FROM vault.secrets WHERE name = 'SUPABASE_URL' LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      v_url := NULL;
    END;
  END IF;

  IF v_key IS NULL THEN
    BEGIN
      SELECT value INTO v_key FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      v_key := NULL;
    END;
  END IF;

  -- 3. Ping sync_orders function if we have valid credentials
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

-- 4. Ensure cron schedule persists
SELECT cron.unschedule('sync-orders-every-minute');

SELECT cron.schedule(
  'sync-orders-every-minute',
  '* * * * *',
  $$ SELECT public.trigger_order_sync_v5(); $$
);

-- 5. Diagnostics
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
