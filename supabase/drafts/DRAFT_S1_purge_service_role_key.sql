-- =============================================================================
-- DRAFT_S1 — purge the hardcoded service_role key from database function bodies
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
--
-- The live service_role JWT for project slhabalxiecobkzbkiqd is committed to this
-- repository in 11 tracked SQL files (10 migrations + consolidated/full_schema.sql).
-- It is also present in .env, .env.local and bot/.env (untracked).
--
-- Because it is in git history, EDITING FILES IS NOT SUFFICIENT. Rotating the key in
-- the Supabase dashboard is mandatory and must happen regardless of whether you run
-- this draft. This draft only stops the database from embedding/reading the literal.
--
-- The rewrite below never writes the key: it matches the quoted literal by pattern
-- and replaces it with a vault lookup.

BEGIN;

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.get_service_role_key()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_key text;
BEGIN
  SELECT decrypted_secret INTO v_key
  FROM vault.decrypted_secrets
  WHERE name = 'SUPABASE_SERVICE_ROLE_KEY'
  LIMIT 1;

  IF v_key IS NULL THEN
    RAISE EXCEPTION 'vault.secrets has no SUPABASE_SERVICE_ROLE_KEY entry';
  END IF;

  RETURN v_key;
END;
$$;

REVOKE ALL ON FUNCTION private.get_service_role_key() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.get_service_role_key() FROM anon, authenticated;

-- Rewrite every function body that still embeds the literal.
-- OIDs are collected first so pg_proc is not mutated while it is being scanned.
DO $$
DECLARE
  v_oid oid;
  v_def text;
  v_new text;
  v_rewritten int := 0;
  v_unmatched int := 0;
BEGIN
  FOR v_oid IN
    SELECT p.oid
    FROM pg_proc p
    WHERE p.prokind = 'f'
      AND p.prosrc ~ 'eyJ[A-Za-z0-9._-]+'
    ORDER BY p.oid
  LOOP
    v_def := pg_get_functiondef(v_oid);
    v_new := regexp_replace(
      v_def,
      '''eyJ[A-Za-z0-9._-]+''',
      'private.get_service_role_key()',
      'g'
    );

    IF v_new = v_def THEN
      v_unmatched := v_unmatched + 1;
      RAISE NOTICE 'S1: prosrc matched but no quoted literal found for oid %', v_oid;
      CONTINUE;
    END IF;

    EXECUTE v_new;
    v_rewritten := v_rewritten + 1;
    RAISE NOTICE 'S1: rewrote function oid %', v_oid;
  END LOOP;

  RAISE NOTICE 'S1: rewrote % function bodies (% unmatched)', v_rewritten, v_unmatched;
END;
$$;

-- pg_cron job commands must not carry the literal either.
DO $$
DECLARE
  v_hits int;
BEGIN
  SELECT count(*) INTO v_hits
  FROM cron.job
  WHERE command ~ 'eyJ[A-Za-z0-9._-]+';

  IF v_hits > 0 THEN
    RAISE WARNING 'S1: % cron.job command(s) still embed the key literal', v_hits;
  ELSE
    RAISE NOTICE 'S1: no cron.job command embeds the key literal';
  END IF;
END;
$$;

COMMIT;

-- =============================================================================
-- VERIFICATION — both queries must return 0 after running this draft
-- =============================================================================
-- SELECT count(*) FROM pg_proc WHERE prosrc ~ 'eyJ[A-Za-z0-9._-]+';
-- SELECT count(*) FROM pg_proc WHERE prosrc LIKE '%service_role%eyJ%';
--
-- SELECT jobid, schedule, command FROM cron.job
--   WHERE command ~ 'eyJ[A-Za-z0-9._-]+';
