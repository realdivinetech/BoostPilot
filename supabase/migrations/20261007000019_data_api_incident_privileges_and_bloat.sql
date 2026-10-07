-- =============================================================================
-- 20261007000019_data_api_incident_privileges_and_bloat.sql
--
-- Fourth and final diagnostic for the PGRST002 outage. Ruled out so far:
--   000016  missing exposed schema   -> the 5 standard candidates all exist
--   000017  connection exhaustion     -> 15/60, authenticator holds 2 live sessions
--   000018  broken catalog expression -> 0 failures across every expression type
--
-- Two DB-side causes remain plausible, and PostgREST's own docs name one of them:
--
--   "If the schema cache queries are slow, the most likely cause is system
--    catalog bloat."  -- docs.postgrest.org/en/stable/references/schema_cache
--
--   1. Catalog bloat: migrations 000010-000014 issued dozens of DDL statements
--      (DROP/CREATE POLICY, REPLICA IDENTITY, 39 CREATE OR REPLACE FUNCTION),
--      each leaving dead tuples in pg_catalog. A schema-cache query that scans
--      pg_proc/pg_class then either times out or returns nothing usable.
--
--   2. Missing USAGE: PostgREST introspects with search_path pointed at the
--      exposed schemas. A schema that exists but is not USAGE-able by
--      `authenticator` fails the introspection with a permission error, which
--      PGRST002 wraps into the generic message.
--
-- Read-only. Note VACUUM cannot run here anyway — it is not allowed inside a
-- transaction block, and every migration runs in one.
-- =============================================================================

DO $$
DECLARE
  r      record;
  v_dead bigint;
  v_live bigint;
  v_saw   text;
BEGIN
  -- 1. Every schema in the database — compare against Exposed Schemas in
  --    Project Settings > Data API. Anything listed there must appear here.
  v_saw := '';
  FOR r IN
    SELECT nspname FROM pg_namespace
     WHERE nspname NOT LIKE 'pg\_%' AND nspname <> 'information_schema'
     ORDER BY nspname
  LOOP
    v_saw := v_saw || r.nspname || ', ';
  END LOOP;
  RAISE NOTICE 'SCHEMAS: %', v_saw;

  -- 2. USAGE for the roles PostgREST actually runs as. Only failures reported.
  FOR r IN
    SELECT n.nspname, ro.rolname
      FROM pg_namespace n
      CROSS JOIN pg_roles ro
     WHERE n.nspname NOT LIKE 'pg\_%'
       AND n.nspname <> 'information_schema'
       AND ro.rolname IN ('authenticator', 'anon', 'authenticated',
                          'service_role', 'postgres')
       AND NOT has_schema_privilege(ro.rolname, n.nspname, 'USAGE')
     ORDER BY 1, 2
  LOOP
    RAISE NOTICE 'PRIVILEGE: % lacks USAGE on %', r.rolname, r.nspname;
  END LOOP;
  RAISE NOTICE 'PRIVILEGE sweep done (no NOTICE above = every role has USAGE)';

  -- 3. Object counts — a schema PostgREST is told to load but cannot see is
  --    invisible to it even when it exists.
  FOR r IN
    SELECT n.nspname, count(*) AS objects
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname NOT LIKE 'pg\_%' AND n.nspname <> 'information_schema'
     GROUP BY 1 ORDER BY objects DESC LIMIT 10
  LOOP
    RAISE NOTICE 'OBJECTS: % = %', r.nspname, r.objects;
  END LOOP;

  -- 4. Catalog bloat — the schemas PostgREST's cache queries scan hardest.
  FOR r IN
    SELECT relname, n_live_tup, n_dead_tup,
           pg_size_pretty(pg_relation_size(relid)) AS sz
      FROM pg_stat_all_tables
     WHERE schemaname = 'pg_catalog'
       AND n_dead_tup > 50
     ORDER BY n_dead_tup DESC
     LIMIT 12
  LOOP
    RAISE NOTICE 'BLOAT: pg_catalog.% live=% dead=% size=%',
      r.relname, r.n_live_tup, r.n_dead_tup, r.sz;
  END LOOP;

  SELECT coalesce(sum(n_live_tup), 0), coalesce(sum(n_dead_tup), 0)
    INTO v_live, v_dead
    FROM pg_stat_all_tables WHERE schemaname = 'pg_catalog';
  RAISE NOTICE 'BLOAT: pg_catalog total live=% dead=%', v_live, v_dead;

  -- 5. Is autovacuum actually running against the catalogs?
  FOR r IN
    SELECT relname, last_autovacuum, last_autoanalyze
      FROM pg_stat_user_tables
     WHERE schemaname = 'pg_catalog'
       AND relname IN ('pg_proc', 'pg_class', 'pg_attribute', 'pg_type')
     ORDER BY relname
  LOOP
    RAISE NOTICE 'AUTOVACUUM: % last_auto_vac=% last_auto_analyze=%',
      r.relname, r.last_autovacuum, r.last_autoanalyze;
  END LOOP;

  -- 6. How long does a PostgREST-shaped catalog query actually take here?
  --    Timed via a nested BEGIN/EXCEPTION block so a failure is reported, not fatal.
  BEGIN
    DECLARE
      t0 timestamptz := clock_timestamp();
      n  bigint;
    BEGIN
      SELECT count(*) INTO n
        FROM pg_proc p
        JOIN pg_namespace ns ON ns.oid = p.pronamespace
       WHERE ns.nspname NOT LIKE 'pg\_%';
      RAISE NOTICE 'TIMING: pg_proc scan returned % rows in %',
        n, clock_timestamp() - t0;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'TIMING: pg_proc scan FAILED: %', SQLERRM;
    END;
  END;
END;
$$;
