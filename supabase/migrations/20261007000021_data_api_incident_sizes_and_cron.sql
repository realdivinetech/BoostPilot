-- =============================================================================
-- 20261007000021_data_api_incident_sizes_and_cron.sql
--
-- 000020 established that the database, not the Data API, is the problem:
--   select1 = 0.1 ms, pg_class = 0.6 ms, but count(*) FROM public.services
--   (1080 live rows) took 4.57 s, and an `authenticator` SELECT — PostgREST's
--   own schema-cache query — had been running 12 s. Catalog reads are fine;
--   user-table reads and PostgREST's introspection are not.
--
-- It also surfaced the shape of the problem:
--   net._http_response   331 MB   (72% of the 458 MB database)
--   cron.job_run_details 103 MB
--   checkpoint write_time 155,419,839 ms = 43 hours cumulative
--   services  n_tup_upd = 32,744 on 1,080 live rows
--   orders    n_tup_upd = 1,319,210 on 516 live rows
--   providers seq_scan  = 1,168,580 on 3 rows
--
-- pg_net is written to by ~20 cron/trigger functions but NOTHING in this repo
-- reads net._http_response back — grep over the whole tree finds only
-- supabase/*.sql calling net.http_post(). cron.job_run_details is likewise only
-- read by migrations. Both are append-only logs with no consumers.
--
-- This migration measures them precisely and dumps the live cron schedule, so a
-- cleanup can be proposed with real numbers instead of guesses. Read-only.
-- =============================================================================

DO $$
DECLARE
  t        timestamptz;
  r        record;
  v_t1     interval;
  v_tcls   interval;
  v_tsvc   interval;
  v_tord   interval;
BEGIN
  t := clock_timestamp(); PERFORM 1;                           v_t1   := clock_timestamp() - t;
  t := clock_timestamp(); PERFORM count(*) FROM pg_class;      v_tcls := clock_timestamp() - t;
  t := clock_timestamp(); PERFORM count(*) FROM public.services; v_tsvc := clock_timestamp() - t;
  t := clock_timestamp(); PERFORM count(*) FROM public.orders; v_tord := clock_timestamp() - t;
  RAISE NOTICE 'TIME select1=% | pg_class=% | services=% | orders=%',
    v_t1, v_tcls, v_tsvc, v_tord;

  -- Precise size of the two log tables, in rows and bytes.
  FOR r IN
    SELECT n.nspname, c.relname,
           c.reltuples::bigint AS est_rows,
           pg_total_relation_size(c.oid) AS bytes
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE (n.nspname, c.relname) IN
           (('net', '_http_response'), ('cron', 'job_run_details'))
     ORDER BY bytes DESC
  LOOP
    RAISE NOTICE 'LOGTABLE %.% est_rows=% size=%',
      r.nspname, r.relname, r.est_rows,
      pg_size_pretty(r.bytes);
  END LOOP;

  -- How much have they churned since stats were reset?
  FOR r IN
    SELECT schemaname, relname, n_tup_ins, n_tup_upd, n_tup_del, n_live_tup
      FROM pg_stat_user_tables
     WHERE (schemaname, relname) IN
           (('net', '_http_response'), ('cron', 'job_run_details'))
  LOOP
    RAISE NOTICE 'CHURN %.% ins=% upd=% del=% live=%',
      r.schemaname, r.relname, r.n_tup_ins, r.n_tup_upd, r.n_tup_del, r.n_live_tup;
  END LOOP;

  -- What is autovacuum working on right now?
  FOR r IN
    SELECT pv.pid, c.relname, pv.phase,
           pv.heap_blks_scanned, pv.heap_blks_total
      FROM pg_stat_progress_vacuum pv
      LEFT JOIN pg_class c ON c.oid = pv.relid
  LOOP
    RAISE NOTICE 'AUTOVACUUM pid=% % phase=% scanned=%/%',
      r.pid, coalesce(r.relname, '?'), r.phase,
      r.heap_blks_scanned, r.heap_blks_total;
  END LOOP;
  RAISE NOTICE 'AUTOVACUUM: % worker(s) active',
    (SELECT count(*) FROM pg_stat_progress_vacuum);

  -- The live cron schedule — this is what migration 000012 produced.
  FOR r IN SELECT jobid, jobname, schedule, active, left(command, 130) AS cmd
             FROM cron.job ORDER BY jobname, jobid
  LOOP
    RAISE NOTICE 'CRON % % % active=% :: %',
      r.jobid, r.jobname, r.schedule, r.active, r.cmd;
  END LOOP;

  -- Recent cron runs: long or failing runs show where the load comes from.
  FOR r IN
    SELECT jobid, status, start_time,
           coalesce(end_time - start_time, interval '0') AS dur,
           left(coalesce(return_message, ''), 60) AS msg
      FROM cron.job_run_details
     ORDER BY start_time DESC
     LIMIT 8
  LOOP
    RAISE NOTICE 'CRONRUN % status=% started=% dur=% %',
      r.jobid, r.status, r.start_time, r.dur, r.msg;
  END LOOP;

  -- Most-updating tables — the write churn driving checkpoint I/O.
  FOR r IN
    SELECT relname, n_tup_upd, n_tup_ins, n_live_tup
      FROM pg_stat_user_tables
     ORDER BY n_tup_upd DESC NULLS LAST
     LIMIT 6
  LOOP
    RAISE NOTICE 'WRITE % upd=% ins=% live=%',
      r.relname, r.n_tup_upd, r.n_tup_ins, r.n_live_tup;
  END LOOP;

  -- ---------------------------------------------------------------------------
  -- POST-CHECKS for 000010/000011/000014, re-run now that the Data API is back.
  -- ---------------------------------------------------------------------------

  -- 000011 (D1): users + transactions must remain FULL, everything else DEFAULT.
  RAISE NOTICE 'POSTCHECK replica-identity FULL -> %',
    (SELECT string_agg(relname, ', ' ORDER BY relname) FROM pg_class
      WHERE relkind = 'r' AND relreplident = 'f');
  RAISE NOTICE 'POSTCHECK replica-identity other(non-d/non-f) -> %',
    (SELECT string_agg(format('%s=%s', relname, relreplident), ', ' ORDER BY relname)
       FROM pg_class WHERE relkind = 'r'
        AND relreplident NOT IN ('d', 'f'));

  -- 000014 (S3): public + private functions carrying a pinned search_path.
  RAISE NOTICE 'POSTCHECK search_path pinned -> % fn(s)',
    (SELECT count(*)
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE p.prokind = 'f'
        AND n.nspname IN ('public', 'private')
        AND EXISTS (SELECT 1 FROM unnest(p.proconfig) c
                     WHERE c LIKE 'search_path=%'));
  RAISE NOTICE 'POSTCHECK search_path UNpinned in scope -> % fn(s)',
    (SELECT count(*)
       FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE p.prokind = 'f'
        AND n.nspname IN ('public', 'private')
        AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}')) c
                         WHERE c LIKE 'search_path=%'));

  -- 000010 (S2): admin_roles must have owner-only writes, no wide FOR ALL.
  RAISE NOTICE 'POSTCHECK admin_roles policies -> %',
    (SELECT count(*) FROM pg_policies WHERE tablename = 'admin_roles');
  FOR r IN SELECT policyname, cmd, qual, with_check FROM pg_policies
            WHERE tablename = 'admin_roles' ORDER BY policyname
  LOOP
    RAISE NOTICE 'POLICY % cmd=% qual=% check=%',
      r.policyname, r.cmd, r.qual, r.with_check;
  END LOOP;
END;
$$;
