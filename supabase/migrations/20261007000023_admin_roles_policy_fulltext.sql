-- =============================================================================
-- 20261007000023_admin_roles_policy_fulltext.sql
--
-- 000021 and 000022 both printed admin_roles_policy's USING clause and both
-- came back truncated at the same point ("... IN ( SELECT"), so we still cannot
-- see what that leftover SELECT policy actually matches on. The write side is
-- already proven closed by 000021 — insert/update/delete are all gated by
-- check_is_owner() — but a SELECT policy that matches a bare subquery could
-- let any authenticated user read the admin roster, so it gets read in chunks
-- where a single RAISE NOTICE cannot hold it.
--
-- Also records the roles each policy is attached to.
--
-- Read-only.
-- =============================================================================

DO $$
DECLARE
  v_qual text;
  r      record;
BEGIN
  FOR r IN SELECT policyname, cmd, qual, with_check, roles
             FROM pg_policies
            WHERE tablename = 'admin_roles'
            ORDER BY policyname
  LOOP
    RAISE NOTICE '=== % (% | roles=%) ===',
      r.policyname, r.cmd, coalesce(r.roles::text, '?');
    v_qual := coalesce(r.qual, '(none)');
    RAISE NOTICE 'LEN %', length(v_qual);
    RAISE NOTICE 'C1 %', left(v_qual, 170);
    RAISE NOTICE 'C2 %', substr(v_qual, 171, 170);
    RAISE NOTICE 'C3 %', substr(v_qual, 341, 170);
    RAISE NOTICE 'C4 %', substr(v_qual, 511, 170);
  END LOOP;
END;
$$;
