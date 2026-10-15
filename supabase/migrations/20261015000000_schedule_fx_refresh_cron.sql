-- Automate FX rate refresh.
--
-- The fx_refresh Edge Function existed but no pg_cron job ever called it, so
-- exchange rates only moved when an admin pressed Refresh on the FX screen.
-- Runs every 6 hours at :10, which keeps the distinct-minute discipline set by
-- 20261007000012 (jobs sit on 5, 20, 25 and the 5/10-minute series).
DO $$
DECLARE
  v_jobid bigint;
  v_url text;
  v_key text;
BEGIN
  -- cron.unschedule(name) errors when the name is absent, so look it up first
  SELECT jobid INTO v_jobid
    FROM cron.job
   WHERE jobname = 'fx-refresh-every-6-hours'
   ORDER BY jobid
   LIMIT 1;

  IF v_jobid IS NOT NULL THEN
    PERFORM cron.unschedule(v_jobid);
  END IF;

  v_url := public.get_vault_secret('SUPABASE_URL');
  v_key := public.get_vault_secret('SUPABASE_SERVICE_ROLE_KEY');

  IF v_url IS NULL OR v_key IS NULL THEN
    RAISE WARNING 'fx-refresh-every-6-hours not scheduled — vault is missing %',
      CASE WHEN v_url IS NULL THEN 'SUPABASE_URL' ELSE 'SUPABASE_SERVICE_ROLE_KEY' END;
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'fx-refresh-every-6-hours',
    '10 */6 * * *',
    format($cron$SELECT net.http_post(
      url := '%s/functions/v1/fx_refresh',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer %s',
        'x-supabase-cron','true'
      ),
      body := '{}'
    );$cron$, v_url, v_key)
  );

  RAISE NOTICE 'D10: scheduled fx-refresh-every-6-hours at 10 */6 * * *';
END $$;

-- Post-check: the job must exist, on minute 10, every 6 hours.
SELECT jobid, jobname, schedule FROM cron.job WHERE jobname = 'fx-refresh-every-6-hours';
