-- =============================================================================
-- 20261007000012_cron_consolidation.sql
-- PROMOTED from supabase/drafts/DRAFT_D9_cron_consolidation.sql
--
-- FINDING
-- -------
-- The migration chain leaves this final cron set (last writer wins per name):
--
--   sync-services-every-6-hours             0 */6 * * *
--   sync-balances-every-hour                0 * * * *
--   refresh-service-health                  0 * * * *
--   sync-order-backlog                      */10 * * * *
--   sync-orders-every-30-seconds            */30 * * * *
--   check-pending-payments-every-5-minutes  */5 * * * *
--   (sync-orders-every-minute               * * * * *   removed at 20260403000001)
--
-- Three problems:
--  1. Four jobs share the top-of-hour slot (minute 0) and all start in the same second.
--  2. sync-orders-every-30-seconds (*/30) and sync-order-backlog (*/10) both fire at
--     :00 and :30 — two independent jobs writing public.orders in the same second with
--     no cross-job lock.
--  3. Job names were scheduled 6x/2x/2x across migrations with no unschedule-first
--     discipline; consolidated/full_schema.sql re-creates sync-orders-every-minute on
--     top of sync-orders-every-30-seconds with a different function version.
--
-- FIX
-- ---
-- Give every job a distinct minute offset at its original cadence (nothing gets more
-- or less frequent), collapse accidental duplicate jobids, and drop the legacy
-- sync-orders-every-minute job if it is present.
--
-- DEFENSIVE: job names that are not scheduled on this database are reported and
-- skipped, so the migration cannot fail because a name in the audit differs from
-- what is actually in cron.job.
-- =============================================================================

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

  -- 2. Re-time the live jobs. Distinct minutes only, original cadence kept:
  --      5   balances             20  health
  --      25  services (0/6/12/18)
  --      3,8,13,...  pending payments (every 5 min)
  --      7,17,27,... backlog          (every 10 min)
  --      15,45 order sync             (every 30 s, moved off :00/:30)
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

    -- Unscheduling every jobid first also collapses accidental duplicates.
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
-- missing the job is left off entirely and payments are never checked. Report the
-- gap loudly instead of leaving it silent. (Read-only — reads decrypted_secrets,
-- which is the view the rest of the migration chain uses; vault.secrets has no
-- plaintext `value` column.)
DO $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  BEGIN
    SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL' LIMIT 1;
    SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY' LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'D9: could not read vault (%); check-pending-payments scheduling not verified', SQLERRM;
    RETURN;
  END;

  IF v_url IS NULL OR v_key IS NULL THEN
    RAISE WARNING 'D9: check-pending-payments-every-5-minutes cannot be scheduled — vault is missing %',
      CASE WHEN v_url IS NULL THEN 'SUPABASE_URL' ELSE 'SUPABASE_SERVICE_ROLE_KEY' END;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- POST-CHECK — every job must sit on a distinct minute slot.
-- ----------------------------------------------------------------------------
SELECT jobid, jobname, schedule FROM cron.job ORDER BY jobname;

-- Must return 0:
SELECT count(*) AS legacy_sync_orders_jobs
FROM cron.job WHERE jobname = 'sync-orders-every-minute';

-- The two orders jobs must not share a minute:
SELECT jobname, schedule FROM cron.job
 WHERE jobname IN ('sync-orders-every-30-seconds', 'sync-order-backlog');
