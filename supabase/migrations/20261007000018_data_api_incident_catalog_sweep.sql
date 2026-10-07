-- =============================================================================
-- 20261007000018_data_api_incident_catalog_sweep.sql
--
-- Third diagnostic. Ruled out so far:
--   000016  exposed-schema list  -> all 5 candidates exist, no override set
--   000017  connections          -> 15/60, authenticator holds 2 live sessions,
--                                   no idle-in-transaction, no runaway queries
--
-- So PostgREST can reach the database but its schema-introspection query is
-- failing. PGRST002 wraps *any* error from that query, and PostgREST reads a
-- fixed set of catalog expressions: function signatures and return types,
-- argument defaults, view bodies, constraint definitions, column type
-- formatting, generated-column and CHECK expressions, domains and casts.
--
-- This sweep evaluates every one of those expressions over the application's
-- schemas and reports the first failure for each category. A single broken
-- expression anywhere in there is enough to take the whole Data API down,
-- because PostgREST builds its cache in one transaction.
--
-- Read-only: nothing is created, altered or dropped.
-- =============================================================================

DO $$
DECLARE
  r      record;
  v_bad  int;
BEGIN
  -- 1. Function return types, identity arguments and argument defaults.
  v_bad := 0;
  FOR r IN
    SELECT p.oid, n.nspname || '.' || p.proname::text || '(' ||
           coalesce(pg_get_function_identity_arguments(p.oid), '') || ')' AS fn
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname IN ('public', 'private')
  LOOP
    BEGIN
      PERFORM pg_get_function_result(r.oid);
      PERFORM pg_get_function_identity_arguments(r.oid);
    EXCEPTION WHEN OTHERS THEN
      v_bad := v_bad + 1;
      RAISE NOTICE 'CATALOG function % : %', r.fn, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'CATALOG functions scanned, % failed', v_bad;

  -- Argument defaults are expressions, not oids — evaluate them separately.
  v_bad := 0;
  FOR r IN
    SELECT p.oid, n.nspname || '.' || p.proname::text AS fn, p.proargdefaults
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname IN ('public', 'private') AND p.proargdefaults IS NOT NULL
  LOOP
    BEGIN
      PERFORM pg_get_expr(r.proargdefaults, r.oid);
    EXCEPTION WHEN OTHERS THEN
      v_bad := v_bad + 1;
      RAISE NOTICE 'CATALOG defaults of % : %', r.fn, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'CATALOG argument defaults scanned, % failed', v_bad;

  -- 2. View bodies and their column types.
  v_bad := 0;
  FOR r IN
    SELECT c.oid, n.nspname || '.' || c.relname::text AS v
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname IN ('public', 'private') AND c.relkind = 'v'
  LOOP
    BEGIN
      PERFORM pg_get_viewdef(r.oid, true);
    EXCEPTION WHEN OTHERS THEN
      v_bad := v_bad + 1;
      RAISE NOTICE 'CATALOG view % : %', r.v, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'CATALOG views scanned, % failed', v_bad;

  -- 3. Constraint definitions (PK/FK/UNIQUE/CHECK), including CHECK expressions,
  --    which RLS-free catalog readers still have to parse.
  v_bad := 0;
  FOR r IN
    SELECT con.oid, n.nspname || '.' || con.conname AS cname, con.conrelid, con.conbin
      FROM pg_constraint con
      JOIN pg_namespace n ON n.oid = con.connamespace
     WHERE n.nspname IN ('public', 'private')
  LOOP
    BEGIN
      PERFORM pg_get_constraintdef(r.oid);
      IF r.conbin IS NOT NULL THEN
        PERFORM pg_get_expr(r.conbin, r.conrelid);
      END IF;
    EXCEPTION WHEN OTHERS THEN
      v_bad := v_bad + 1;
      RAISE NOTICE 'CATALOG constraint % : %', r.cname, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'CATALOG constraints scanned, % failed', v_bad;

  -- 4. Column type formatting + generated column expressions.
  v_bad := 0;
  FOR r IN
    SELECT ad.adrelid, ad.adbin,
           n.nspname || '.' || c.relname || '.' || a.attname AS col,
           format_type(a.atttypid, a.atttypmod) AS ftype
      FROM pg_attrdef ad
      JOIN pg_attribute a ON a.attrelid = ad.adrelid AND a.attnum = ad.adnum
      JOIN pg_class c ON c.oid = ad.adrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname IN ('public', 'private')
       AND a.attnum > 0 AND NOT a.attisdropped
       AND c.relkind IN ('r', 'p', 'v', 'm')
  LOOP
    BEGIN
      PERFORM pg_get_expr(r.adbin, r.adrelid);
    EXCEPTION WHEN OTHERS THEN
      v_bad := v_bad + 1;
      RAISE NOTICE 'CATALOG column default/generated % : %', r.col, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'CATALOG column defaults scanned, % failed', v_bad;

  -- 5. Domains and casts — format_type() walks both.
  v_bad := 0;
  FOR r IN SELECT oid, typname FROM pg_type WHERE typtype = 'd' LOOP
    BEGIN
      PERFORM format_type(r.oid, NULL);
      PERFORM pg_catalog.pg_get_domain_constraints(r.oid, true, true, true);
    EXCEPTION WHEN OTHERS THEN
      v_bad := v_bad + 1;
      RAISE NOTICE 'CATALOG domain % : %', r.typname, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'CATALOG domains scanned, % failed', v_bad;

  -- 6. The information_schema views PostgREST itself selects from.
  BEGIN
    PERFORM count(*) FROM information_schema.tables;
    PERFORM count(*) FROM information_schema.columns;
    PERFORM count(*) FROM information_schema.key_column_usage;
    PERFORM count(*) FROM information_schema.table_constraints;
    PERFORM count(*) FROM information_schema.referential_constraints;
    RAISE NOTICE 'CATALOG information_schema: ok';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'CATALOG information_schema FAILED: %', SQLERRM;
  END;

  -- 7. Finally: does a plain PostgREST-shaped query over a real table work
  --    when run in this transaction? If this fails the error is not catalog-side.
  BEGIN
    PERFORM count(*) FROM public.services;
    PERFORM count(*) FROM public.admin_roles;
    RAISE NOTICE 'CATALOG table reads: ok';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'CATALOG table reads FAILED: %', SQLERRM;
  END;

  RAISE NOTICE 'CATALOG sweep complete';
END;
$$;
