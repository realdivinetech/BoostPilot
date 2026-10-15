-- Schedule fx_refresh, reading the vault at RUNTIME rather than inlining the
-- URL and key at schedule time.
--
-- 20261015000000 refused to schedule because vault.secrets currently holds the
-- literal string "null" for SUPABASE_URL. This version still schedules the job,
-- but resolves the secret on every run, so it starts working as soon as the
-- vault entries are corrected — no re-scheduling needed.
--
-- The app also auto-refreshes FX rates when they are older than 6 hours on
-- miniapp traffic (refreshFXRatesIfStale), so rates stay fresh even if this
-- job never fires.
DO $$
DECLARE
  v_jobid bigint;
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

  PERFORM cron.schedule(
    'fx-refresh-every-6-hours',
    '10 */6 * * *',
    $cmd$
    SELECT net.http_post(
      url := public.get_vault_secret('SUPABASE_URL') || '/functions/v1/fx_refresh',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer ' || public.get_vault_secret('SUPABASE_SERVICE_ROLE_KEY'),
        'x-supabase-cron','true'
      ),
      body := '{}'
    );
    $cmd$
  );

  RAISE NOTICE 'D11: scheduled fx-refresh-every-6-hours at 10 */6 * * * (runtime vault lookup)';
END $$;

-- Post-check: the job must exist, on minute 10, every 6 hours.
SELECT jobid, jobname, schedule FROM cron.job WHERE jobname = 'fx-refresh-every-6-hours';
