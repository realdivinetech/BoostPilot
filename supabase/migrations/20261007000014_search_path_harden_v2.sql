-- =============================================================================
-- 20261007000014_search_path_harden_v2.sql
--
-- Retry of 20261007000013, which completed successfully but hardened 0
-- functions: its `regexp_replace(v_def, ';\s*$', ...)` guard expected
-- pg_get_functiondef() output to end with a statement terminator, and it does
-- not — every one of the 39 candidates fell through to the "could not locate
-- trailing semicolon" branch and was skipped. Nothing was modified by 000013.
--
-- This version does not use a regex at all: rtrim the definition, strip a
-- trailing ';' if one happens to be present, then append the SET clause as a
-- plain string. Each EXECUTE runs in its own PL/pgSQL EXCEPTION subtransaction
-- so a single unparseable definition is reported and skipped instead of
-- aborting the whole migration and rolling back the functions that were fine.
--
-- Scope is unchanged from 000013: only the application's own schemas (public,
-- private), only prokind = 'f', only SECURITY DEFINER, and only where
-- pg_proc.proconfig does not already pin search_path. Platform-managed schemas
-- (auth, storage, realtime, vault, graphql, extensions) are deliberately out of
-- scope — rewriting those would mean editing Supabase-managed code.
--
-- Path chosen: `public, pg_temp` for public functions, `<schema>, public, pg_temp`
-- otherwise. `public` is deliberately before `pg_temp` so a temp object can never
-- shadow a real one; pg_catalog is always searched first by Postgres. `auth` is
-- not added — putting it on the path would let auth.users shadow public.users.
-- =============================================================================

DO $$
DECLARE
  v_oid oid;
  v_schema text;
  v_name text;
  v_def text;
  v_new text;
  v_path text;
  v_hardened int := 0;
  v_skipped int := 0;
  v_failed  int := 0;
BEGIN
  FOR v_oid, v_schema, v_name IN
    SELECT p.oid, n.nspname, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.prosecdef
      AND p.prokind = 'f'
      AND n.nspname IN ('public', 'private')
      AND (
        p.proconfig IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'
        )
      )
    ORDER BY n.nspname, p.proname, p.oid
  LOOP
    v_def := rtrim(pg_get_functiondef(v_oid));

    -- Belt and braces: never emit a second search_path if one slipped through.
    IF v_def ~ 'SET search_path\s*=' THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    -- pg_get_functiondef() emits no trailing statement terminator, but tolerate
    -- one if a future version adds it, so we never produce a doubled terminator.
    IF right(v_def, 1) = ';' THEN
      v_def := left(v_def, length(v_def) - 1);
    END IF;

    IF v_schema = 'public' THEN
      v_path := 'public, pg_temp';
    ELSE
      v_path := format('%I, public, pg_temp', v_schema);
    END IF;

    v_new := v_def || format(' SET search_path = %s;', v_path);

    BEGIN
      EXECUTE v_new;
      v_hardened := v_hardened + 1;
    EXCEPTION WHEN OTHERS THEN
      v_failed := v_failed + 1;
      RAISE NOTICE 'S3v2: FAILED %.% (%): %', v_schema, v_name, v_oid, SQLERRM;
    END;
  END LOOP;

  RAISE NOTICE 'S3v2: hardened %, already-pinned/skipped %, failed %',
    v_hardened, v_skipped, v_failed;
END;
$$;

-- ----------------------------------------------------------------------------
-- POST-CHECK 1 — must return 0.
-- ----------------------------------------------------------------------------
SELECT n.nspname, p.proname, p.oid::regprocedure::text
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.prosecdef
  AND p.prokind = 'f'
  AND n.nspname IN ('public', 'private')
  AND (p.proconfig IS NULL
       OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'))
ORDER BY 1, 2;

-- POST-CHECK 2 — the paths actually pinned (review the list).
SELECT n.nspname, p.proname, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.prosecdef AND p.prokind = 'f' AND n.nspname IN ('public', 'private')
ORDER BY 1, 2;
