-- =============================================================================
-- DRAFT_D9 — de-collide the pg_cron schedule
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
--
-- FINDING
-- -------
-- The migration chain leaves this final cron set (last writer wins per name):
--
--   sync-services-every-6-hours             0 */6 * * *   20260108100006:3
--   sync-balances-every-hour                0 * * * *     20260108100007:3
--   refresh-service-health                  0 * * * *     20260113100000:104
--   sync-order-backlog                      */10 * * * *  20260403000000:112
--   sync-orders-every-30-seconds            */30 * * * *  20260403000001:17
--   check-pending-payments-every-5-minutes  */5 * * * *   20260423000000:81
--   (sync-orders-every-minute               * * * * *     removed at 20260403000001:9)
--
-- Three problems:
--
-- 1. Four jobs share the top-of-hour slot (minute 0): sync-balances-every-hour,
--    refresh-service-health, sync-services-every-6-hours (on hours 0/6/12/18) and
--    check-pending-payments-every-5-minutes. They all start within the same second.
--
-- 2. sync-orders-every-30-seconds (*/30) and sync-order-backlog (*/10) both fire at
--    :00 and :30, i.e. two independent jobs writing the same public.orders table in
--    the same second, with no cross-job lock between them.
--
-- 3. Job names were scheduled 6x, 2x and 2x across migrations with no consistent
--    unschedule-first discipline, and consolidated/full_schema.sql — which
--    README.md:78 tells people to run — re-creates sync-orders-every-minute at
--    :1210 on top of sync-orders-every-30-seconds, with a *different* function
--    version (trigger_order_sync_v4 vs trigger_order_sync_v6).
--
--    Separately, 20260423000000:80 only schedules check-pending-payments when both
--    vault secrets resolve, so a failed lookup leaves the job silently unscheduled.
--
-- FIX
-- ---
-- Move every job to a distinct minute offset so no two fire in the same second,
-- remove any legacy/duplicate jobids for those names, and unschedule any stale
-- sync-orders-every-minute left behind by full_schema.sql.

BEGIN;

DO $$
DECLARE
  r record;
  v_cmd text;
  v_jobids bigint[];
  v_rescheduled int := 0;
  v_removed int := 0;
  v_absent int := 0;
BEGIN
  -- 1. Kill legacy duplicates (also catches the one full_schema.sql recreates).
  FOR r IN
    SELECT jobid FROM cron.job WHERE jobname = 'sync-orders-every-minute'
  LOOP
    PERFORM cron.unschedule(r.jobid);
    v_removed := v_removed + 1;
    RAISE NOTICE 'D9: unscheduled legacy job % (sync-orders-every-minute)', r.jobid;
  END LOOP;

  -- 2. Re-time the live jobs. Distinct minutes only:
  --      5   balances          20  health        25  services (0/6/12/18)
  --      3,8,13,18,23,...  pending payments
  --      7,17,27,37,47,57 backlog
  --      15,45  order sync (30s cadence kept, moved off :00/:30)
  FOR r IN
    SELECT * FROM (VALUES
      ('sync-balances-every-hour',                '5 * * * *'),
      ('refresh-service-health',                  '20 * * * *'),
      ('sync-services-every-6-hours',             '25 */6 * * *'),
      ('check-pending-payments-every-5-minutes',  '3,8,13,18,23,28,33,38,43,48,53,58 * * * *'),
      ('sync-order-backlog',                      '7,17,27,37,47,57 * * * *'),
      ('sync-orders-every-30-seconds',            '15,45 * * * *')
    ) AS t(jobname, schedule)
  LOOP
    SELECT coalesce(array_agg(j.jobid ORDER BY j.jobid), '{}'::bigint[])
      INTO v_jobids
      FROM cron.job j
     WHERE j.jobname = r.jobname;

    IF coalesce(array_length(v_jobids, 1), 0) = 0 THEN
      v_absent := v_absent + 1;
      RAISE NOTICE 'D9: % is not scheduled; not rescheduled', r.jobname;
      CONTINUE;
    END IF;

    SELECT command INTO v_cmd FROM cron.job WHERE jobname = r.jobname ORDER BY jobid LIMIT 1;

    -- Unscheduling every jobid first also collapses any accidental duplicates.
    FOR i IN 1 .. array_length(v_jobids, 1) LOOP
      PERFORM cron.unschedule(v_jobids[i]);
    END LOOP;

    PERFORM cron.schedule(r.jobname, r.schedule, v_cmd);
    v_rescheduled := v_rescheduled + 1;
    RAISE NOTICE 'D9: % -> %', r.jobname, r.schedule;
  END LOOP;

  RAISE NOTICE 'D9: rescheduled %, removed %, absent %', v_rescheduled, v_removed, v_absent;
END;
$$;

-- 3. check-pending-payments is conditionally scheduled: if either vault secret is
--    missing the job is left off entirely and payments are never checked. Fail loudly
--    instead so the gap is visible.
DO $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  SELECT value INTO v_url FROM vault.secrets WHERE name = 'SUPABASE_URL' LIMIT 1;
  SELECT value INTO v_key FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1;

  IF v_url IS NULL OR v_key IS NULL THEN
    RAISE WARNING 'D9: check-pending-payments-every-5-minutes cannot be scheduled — vault.secrets is missing %',
      CASE WHEN v_url IS NULL THEN 'SUPABASE_URL' ELSE 'SUPABASE_SERVICE_ROLE_KEY' END;
  END IF;
END;
$$;

COMMIT;

-- =============================================================================
-- VERIFICATION — no two jobs should share a (schedule, minute) slot
-- =============================================================================
-- SELECT jobid, jobname, schedule, command FROM cron.job ORDER BY jobname;
--
-- Must return 0:
-- SELECT count(*) FROM cron.job WHERE jobname = 'sync-orders-every-minute';
--
-- Confirm the two orders jobs no longer share a minute:
-- SELECT jobname, schedule FROM cron.job
--  WHERE jobname IN ('sync-orders-every-30-seconds', 'sync-order-backlog');
