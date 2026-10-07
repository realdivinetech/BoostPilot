-- =============================================================================
-- 20261007000013_search_path_harden.sql
-- PROMOTED from supabase/drafts/DRAFT_S3_search_path_harden.sql
--
-- FINDING
-- -------
-- The migration chain defines ~99 SECURITY DEFINER functions; only 9 carry
-- SET search_path. The rest inherit the calling role's search_path, so an
-- unqualified object name inside a definer-rights function resolves against
-- whatever schemas the invoker happens to have on their path — the classic
-- definer-rights resolution hazard (search_path injection).
--
-- APPROACH
-- --------
-- For every SECURITY DEFINER function in public/ (and private/) that has no
-- search_path pinned, re-issue pg_get_functiondef with ` SET search_path = ...`
-- appended where the trailing semicolon was.
--
--   public function  -> SET search_path = public, pg_temp
--   other schema     -> SET search_path = <schema>, public, pg_temp
--
-- `public` is placed before `pg_temp` deliberately: pg_temp is searched last so a
-- temp object can never shadow a real one. Postgres always puts pg_catalog first.
--
-- `auth` and `extensions` are intentionally NOT added. Putting `auth` on the path
-- would let auth.users shadow public.users for any function referencing `users`
-- unqualified — a behaviour change, not a hardening.
--
-- SCOPE — narrowed from the draft
-- -------------------------------
-- The draft looped over every schema in the database. This one is restricted to
-- `public` and `private`, i.e. the application's own functions: rewriting
-- `auth.*`, `storage.*`, `realtime.*`, `vault.*` or `graphql.*` definitions would
-- mean editing platform-managed code, which is out of scope for an app migration
-- and could break Supabase Auth.
--
-- Also excluded: any function whose proconfig already pins search_path (checked
-- both via pg_proc.proconfig and via the emitted definition), and anything that is
-- not prokind = 'f' (aggregates, windows, procedures are skipped).
-- =============================================================================

DO $$
DECLARE
  v_oid oid;
  v_schema text;
  v_def text;
  v_new text;
  v_path text;
  v_hardened int := 0;
  v_skipped int := 0;
BEGIN
  FOR v_oid, v_schema IN
    SELECT p.oid, n.nspname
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
    ORDER BY n.nspname, p.proname
  LOOP
    v_def := pg_get_functiondef(v_oid);

    IF v_def ~ 'SET search_path\s*=' THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    IF v_schema = 'public' THEN
      v_path := 'public, pg_temp';
    ELSE
      v_path := format('%I, public, pg_temp', v_schema);
    END IF;

    -- pg_get_functiondef ends the statement with `;`; swap it for the new clause
    -- so the appended option lands before the statement terminator.
    v_new := regexp_replace(v_def, ';\s*$', format(' SET search_path = %s;', v_path), '');

    IF v_new = v_def THEN
      v_skipped := v_skipped + 1;
      RAISE NOTICE 'S3: could not locate trailing semicolon for oid %', v_oid;
      CONTINUE;
    END IF;

    EXECUTE v_new;
    v_hardened := v_hardened + 1;
  END LOOP;

  RAISE NOTICE 'S3: hardened % SECURITY DEFINER function(s), % skipped', v_hardened, v_skipped;
END;
$$;

-- ----------------------------------------------------------------------------
-- POST-CHECK 1 — must return 0.
-- ----------------------------------------------------------------------------
SELECT n.nspname, p.proname
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.prosecdef
  AND p.prokind = 'f'
  AND n.nspname IN ('public', 'private')
  AND (p.proconfig IS NULL
       OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'))
ORDER BY 1, 2;

-- POST-CHECK 2 — review what the path was pinned to.
SELECT n.nspname, p.proname, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.prosecdef AND p.prokind = 'f' AND n.nspname IN ('public', 'private')
ORDER BY 1, 2;
