-- =============================================================================
-- 20261007000022_incident_followup_scope_and_policy_audit.sql
--
-- Follow-up to 000021. Everything is reachable again after the project restart;
-- this closes three loose ends that 000021 could only report in counts.
--
-- 1. 000021 counted 48 pinned / 6 UNPINNED functions across public + private,
--    but 000014 deliberately scoped the hardening to p.prosecdef (SECURITY
--    DEFINER) only — that is where a hijacked search_path actually elevates
--    privilege, since an INVOKER function runs with the caller's own rights.
--    This prints prosecdef alongside the 6 so the split is provable rather
--    than assumed. If any is a definer function, it is hardened right here,
--    so this migration is idempotent either way.
--
-- 2. 000021 listed 5 admin_roles policies but RAISe truncated
--    admin_roles_policy's USING clause, so we cannot yet see whether that
--    leftover SELECT policy is as narrow as admin_roles_select_own.
--
-- 3. The service_role probe for get_top_services returned PGRST202
--    ("no parameter n") — the function exists under a different argument name.
--    Print the real signature so the probe can be corrected.
--
-- Read-only apart from the conditional definer re-pin in step 1.
-- =============================================================================

DO $$
DECLARE
  v_oid      oid;
  v_schema   text;
  v_name     text;
  v_def      text;
  v_new      text;
  v_path     text;
  v_repinned int := 0;
  v_definer  int := 0;
  r          record;
BEGIN
  -- 1. Unpinned in-scope functions, split by prosecdef.
  FOR r IN
    SELECT p.oid, n.nspname, p.proname, p.prosecdef
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE p.prokind = 'f'
       AND n.nspname IN ('public', 'private')
       AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}'::text[])) c
                        WHERE c LIKE 'search_path=%')
     ORDER BY p.prosecdef DESC, n.nspname, p.proname
  LOOP
    IF r.prosecdef THEN
      v_definer := v_definer + 1;
      RAISE NOTICE 'UNPINNED DEFINER (must be 0) %.%', r.nspname, r.proname;
    ELSE
      RAISE NOTICE 'unpinned invoker %.% (out of S3 scope by design)',
        r.nspname, r.proname;
    END IF;
  END LOOP;
  RAISE NOTICE 'UNPINNED totals: definer=% invoker=%',
    v_definer,
    (SELECT count(*)
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE p.prokind = 'f'
        AND n.nspname IN ('public', 'private')
        AND NOT p.prosecdef
        AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}'::text[])) c
                         WHERE c LIKE 'search_path=%'));

  -- Safety net: pin any SECURITY DEFINER that is still unpinned.
  FOR v_oid, v_schema, v_name IN
    SELECT p.oid, n.nspname, p.proname
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE p.prosecdef
       AND p.prokind = 'f'
       AND n.nspname IN ('public', 'private')
       AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}'::text[])) c
                        WHERE c LIKE 'search_path=%')
  LOOP
    v_def := rtrim(pg_get_functiondef(v_oid));
    IF v_def ~ 'SET search_path\s*=' THEN
      CONTINUE;
    END IF;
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
      v_repinned := v_repinned + 1;
      RAISE NOTICE 're-pinned %.%', v_schema, v_name;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 're-pin FAILED %.% (%): %', v_schema, v_name, v_oid, SQLERRM;
    END;
  END LOOP;
  RAISE NOTICE 'S3 follow-up: re-pinned % definer function(s)', v_repinned;

  -- 2. Full predicates for every admin_roles policy.
  FOR r IN SELECT policyname, cmd, coalesce(qual, '(none)') AS q,
                  coalesce(with_check, '(none)') AS w
             FROM pg_policies
            WHERE tablename = 'admin_roles'
            ORDER BY policyname
  LOOP
    RAISE NOTICE 'POLICY-FULL % % USING % WITH CHECK %',
      r.policyname, r.cmd, r.q, r.w;
  END LOOP;

  -- 3. Real signature of get_top_services for the probe.
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'get_top_services'
  LOOP
    RAISE NOTICE 'SIGNATURE %', r.sig;
  END LOOP;
END;
$$;
