-- =============================================================================
-- 20261007000020_data_api_incident_is_the_database_slow.sql
--
-- 000019 ended with a smoking gun: a trivial `count(*)` over pg_proc returned
-- 186 rows in 11.0 seconds. PostgREST's schema-cache query is a multi-catalog
-- join far heavier than that, so it cannot finish within any sane timeout —
-- which is exactly what PGRST002 reports. The Data API is not misconfigured;
-- the database underneath it is starved.
--
-- This migration separates three possibilities:
--   a) the whole database is slow  -> a bare `SELECT 1` is slow too
--   b) only catalog reads are slow -> catalog I/O or lock contention
--   c) only user tables are slow   -> table I/O / bloat / vacuum storms
--
-- It also captures the resource counters that explain the result: database
-- size, cache hit ratio, checkpoint pressure, per-table sequential scans and
-- every session's wait event at the moment of the measurement.
--
-- Read-only.
-- =============================================================================

DO $$
DECLARE
  t        timestamptz;
  r        record;
  v_t1     interval;
  v_tcls   interval;
  v_tsvc   interval;
  v_tord   interval;
  v_hit    numeric;
  v_total  bigint;
BEGIN
  t := clock_timestamp(); PERFORM 1;                                  v_t1   := clock_timestamp() - t;
  t := clock_timestamp(); PERFORM count(*) FROM pg_class;             v_tcls := clock_timestamp() - t;
  t := clock_timestamp(); PERFORM count(*) FROM public.services;      v_tsvc := clock_timestamp() - t;
  t := clock_timestamp(); PERFORM count(*) FROM public.orders;        v_tord := clock_timestamp() - t;

  RAISE NOTICE 'TIME select1=% | pg_class=% | services=% | orders=%',
    v_t1, v_tcls, v_tsvc, v_tord;

  RAISE NOTICE 'SIZE database=%', pg_size_pretty(pg_database_size(current_database()));

  -- Cache hit ratio: near 100 means the slowness is not "cold cache".
  SELECT sum(blks_hit), sum(blks_hit) + sum(blks_read)
    INTO v_hit, v_total
    FROM pg_stat_database WHERE datname = current_database();
  RAISE NOTICE 'CACHE hit_ratio=%', round(100.0 * v_hit / nullif(v_total, 0), 2);

  -- Checkpoint pressure — high write/dirty volume shows up here.
  BEGIN
    FOR r IN SELECT * FROM pg_stat_checkpointer LIMIT 1 LOOP
      RAISE NOTICE 'CHECKPOINT num_timed=% num_requested=% write_time=% sync_time=% buffers_written=%',
        r.num_timed, r.num_requested, r.write_time, r.sync_time, r.buffers_written;
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'CHECKPOINT unavailable: %', SQLERRM;
  END;

  -- Where is every session waiting right now?
  FOR r IN
    SELECT coalesce(wait_event_type, '(none)') AS wt,
           coalesce(wait_event, '-')           AS we,
           count(*)                            AS c,
           count(*) FILTER (WHERE state = 'active') AS active
      FROM pg_stat_activity
     GROUP BY 1, 2 ORDER BY c DESC LIMIT 10
  LOOP
    RAISE NOTICE 'WAIT: %/% count=% active=%', r.wt, r.we, r.c, r.active;
  END LOOP;

  -- Any session doing real work right now?
  FOR r IN
    SELECT pid, usename, state, now() - query_start AS runtime,
           left(regexp_replace(query, '\s+', ' ', 'g'), 100) AS q
      FROM pg_stat_activity
     WHERE state = 'active' AND pid <> pg_backend_pid()
       AND query NOT ILIKE '%pg_stat_%'
     ORDER BY query_start LIMIT 6
  LOOP
    RAISE NOTICE 'ACTIVE: % % % :: %', r.pid, r.usename, r.runtime, r.q;
  END LOOP;

  -- Tables that have been hammered with sequential scans since reset.
  FOR r IN
    SELECT relname, seq_scan, seq_tup_read, idx_scan, n_tup_ins, n_tup_upd, n_live_tup
      FROM pg_stat_user_tables
     WHERE seq_scan > 0
     ORDER BY seq_tup_read DESC NULLS LAST LIMIT 8
  LOOP
    RAISE NOTICE 'SCANS: % seq_scan=% seq_tup_read=% idx_scan=% ins=% upd=% live=%',
      r.relname, r.seq_scan, r.seq_tup_read, r.idx_scan,
      r.n_tup_ins, r.n_tup_upd, r.n_live_tup;
  END LOOP;

  -- Biggest relations overall.
  FOR r IN
    SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) AS sz
      FROM pg_stat_user_tables
     ORDER BY pg_total_relation_size(relid) DESC LIMIT 6
  LOOP
    RAISE NOTICE 'SIZE: % = %', r.relname, r.sz;
  END LOOP;
END;
$$;
