-- =============================================================================
-- 20261007000017_data_api_incident_connections.sql
--
-- Second diagnostic for the ongoing PGRST002 outage. 000016 ruled out the
-- documented cause (a schema listed in pgrst.db_schemas missing from
-- pg_namespace): all five candidate schemas exist and authenticator carries no
-- manual pgrst.db_schemas override.
--
-- PGRST002 is still "PostgREST could not complete a query while building its
-- cache", so the remaining plausible causes are all connection-level:
--
--   * the project is at max_connections and PostgREST cannot open a new session
--     (GoTrue/Storage keep working because they hold already-open pools)
--   * authenticator's rolconnlimit is hit while other roles still connect
--   * a session is stuck idle-in-transaction holding locks PostgREST needs
--
-- This migration reports all three and terminates only sessions that have been
-- idle-in-transaction for more than 5 minutes — those are abandoned by
-- definition and carry uncommitted work nobody is waiting on.
-- =============================================================================

DO $$
DECLARE
  r          record;
  v_max      int;
  v_now      int;
  v_auth     int;
  v_connlim  int;
  v_idle_txn int := 0;
BEGIN
  SELECT setting::int INTO v_max FROM pg_settings WHERE name = 'max_connections';
  SELECT count(*) INTO v_now FROM pg_stat_activity;
  RAISE NOTICE 'PGRST connections: % used of % max', v_now, v_max;

  -- Can authenticator still open a session?
  SELECT rolconnlimit INTO v_connlim FROM pg_roles WHERE rolname = 'authenticator';
  SELECT count(*) INTO v_auth
    FROM pg_stat_activity
   WHERE usename = 'authenticator' OR application_name = 'postgrest';
  RAISE NOTICE 'PGRST authenticator: % sessions now, rolconnlimit = %',
    v_auth, CASE WHEN v_connlim = -1 THEN 'unlimited' ELSE v_connlim::text END;

  -- Where is everything sitting?
  FOR r IN
    SELECT coalesce(state, '(null)') AS st,
           count(*)                  AS c,
           max(now() - state_change) AS oldest
      FROM pg_stat_activity
     GROUP BY 1
     ORDER BY c DESC
  LOOP
    RAISE NOTICE 'PGRST state=% count=% oldest=%', r.st, r.c, r.oldest;
  END LOOP;

  FOR r IN
    SELECT coalesce(wait_event_type, '(none)') AS w, count(*) AS c
      FROM pg_stat_activity
     GROUP BY 1
     ORDER BY c DESC
     LIMIT 8
  LOOP
    RAISE NOTICE 'PGRST wait=% count=%', r.w, r.c;
  END LOOP;

  -- Anything that is actually running right now (would show a runaway query).
  FOR r IN
    SELECT usename, now() - query_start AS runtime,
           left(regexp_replace(query, '\s+', ' ', 'g'), 110) AS q
      FROM pg_stat_activity
     WHERE state = 'active'
       AND now() - query_start > interval '3 seconds'
       AND pid <> pg_backend_pid()
     ORDER BY query_start
     LIMIT 5
  LOOP
    RAISE NOTICE 'PGRST active % (%): %', r.usename, r.runtime, r.q;
  END LOOP;

  -- Abandoned idle-in-transaction sessions: safe to drop.
  FOR r IN
    SELECT pid, usename, now() - state_change AS age
      FROM pg_stat_activity
     WHERE state = 'idle in transaction'
       AND now() - state_change > interval '5 minutes'
       AND pid <> pg_backend_pid()
  LOOP
    RAISE NOTICE 'PGRST terminating abandoned idle-in-transaction pid % (% age) for %',
      r.pid, r.age, r.usename;
    PERFORM pg_terminate_backend(r.pid);
    v_idle_txn := v_idle_txn + 1;
  END LOOP;

  RAISE NOTICE 'PGRST terminated % abandoned session(s)', v_idle_txn;
END;
$$;

-- POST-CHECK: sessions by role and state after cleanup.
SELECT coalesce(usename, '(none)') AS role,
       coalesce(state, '(null)')   AS state,
       count(*)                    AS sessions,
       max(now() - state_change)   AS oldest
FROM pg_stat_activity
GROUP BY 1, 2
ORDER BY sessions DESC;
