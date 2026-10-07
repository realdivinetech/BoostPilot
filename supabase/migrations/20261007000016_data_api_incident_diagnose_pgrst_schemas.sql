-- =============================================================================
-- 20261007000016_data_api_incident_diagnose_pgrst_schemas.sql
--
-- INCIDENT: every /rest/v1 request returned 503 PGRST002 "Could not query the
-- database for the schema cache" while the database itself was healthy
-- (Supabase CLI, GoTrue and Storage all kept working; status.supabase.com was
-- green). PGRST002 means PostgREST failed while *building* the cache, and the
-- documented cause is: **a schema listed in `pgrst.db_schemas` does not exist
-- in pg_namespace**. PostgREST cannot build its cache if any configured schema
-- is missing, so the entire Data API goes down.
--
--   https://supabase.com/docs/guides/troubleshooting/
--     postgrest-error-pgrst002-could-not-query-the-database-for-the-schema-cache
--
-- Read nothing that could contain a credential: only the `pgrst.db_schemas`
-- line of authenticator's role settings is read, never the whole setconfig.
--
-- Self-healing: for every configured schema that is missing, recreate it empty
-- (step 1 of the documented fix) and notify PostgREST to reload. The schema
-- should afterwards be removed from Exposed Schemas in the dashboard if it is
-- no longer wanted — that part has to happen in the UI, not in SQL.
-- =============================================================================

DO $$
DECLARE
  v_cfg      text;
  v_schema   text;
  v_expected text[];
  v_missing  text[] := '{}';
  v_repaired text[] := '{}';
  v_ok       int := 0;
BEGIN
  -- What PostgREST has been told to load.
  SELECT (regexp_match(x, '^pgrst\.db_schemas=(.*)$'))[1]
    INTO v_cfg
    FROM pg_db_role_setting s
    JOIN pg_roles ro ON ro.oid = s.setrole
    CROSS JOIN LATERAL unnest(s.setconfig) AS x
   WHERE ro.rolname = 'authenticator'
     AND x LIKE 'pgrst.db_schemas=%'
   LIMIT 1;

  IF v_cfg IS NULL THEN
    RAISE NOTICE 'PGRST diagnose: authenticator has no pgrst.db_schemas override';
    v_expected := ARRAY['public', 'graphql_public', 'graphql', 'private', 'extensions'];
  ELSE
    RAISE NOTICE 'PGRST diagnose: pgrst.db_schemas = %', v_cfg;
    SELECT array_agg(btrim(b, '"')) INTO v_expected
      FROM unnest(string_to_array(v_cfg, ',')) AS b
     WHERE btrim(b, '"') <> '';
  END IF;

  FOREACH v_schema IN ARRAY coalesce(v_expected, ARRAY[]::text[])
  LOOP
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = v_schema) THEN
      v_ok := v_ok + 1;
    ELSE
      v_missing := v_missing || v_schema;
      EXECUTE format('CREATE SCHEMA IF NOT EXISTS %I', v_schema);
      v_repaired := v_repaired || v_schema;
      RAISE NOTICE 'PGRST diagnose: MISSING schema "%" — recreated empty', v_schema;
    END IF;
  END LOOP;

  RAISE NOTICE 'PGRST diagnose: % present, % missing (%)',
    v_ok,
    coalesce(array_length(v_missing, 1), 0),
    CASE WHEN cardinality(v_missing) = 0 THEN '-'
         ELSE array_to_string(v_missing, ', ') END;

  IF cardinality(v_repaired) > 0 THEN
    RAISE NOTICE 'PGRST diagnose: recreated % — removing them from Exposed Schemas in the dashboard is still required',
      array_to_string(v_repaired, ', ');
    NOTIFY pgrst, 'reload schema';
  END IF;
END;
$$;

-- POST-CHECK: the schemas PostgREST expects, each with its existence flag.
SELECT nspname, 'present' AS state
FROM pg_namespace
WHERE nspname IN ('public', 'graphql_public', 'graphql', 'private', 'extensions')
UNION ALL
SELECT x, 'MISSING' FROM unnest(ARRAY['public','graphql_public','graphql','private','extensions']) x
WHERE NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = x)
ORDER BY 1;
