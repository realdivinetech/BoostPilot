-- =============================================================================
-- 20261007000010_admin_roles_hardening.sql
-- PROMOTED from supabase/drafts/DRAFT_S2_admin_roles_hardening.sql
--
-- FINDING
-- -------
-- The migration chain leaves these final policies on public.admin_roles:
--
--   admin_roles_insert                       WITH CHECK (public.check_is_owner())
--   admin_roles_update                       (never dropped since 20260108000002)
--   admin_roles_delete                       (never dropped since 20260108000002)
--   "Admins can view and manage admin_roles" FOR ALL USING (public.is_admin())
--   admin_roles_select_own                   SELECT own row OR check_is_admin()
--
-- The FOR ALL / is_admin() policy is the problem: any row whose role is 'admin',
-- 'moderator', 'support', 'finance', 'analyst' or 'viewer' passes check_is_admin(),
-- and FOR ALL with USING but no WITH CHECK applies USING as the check for inserts
-- too. Such an admin can INSERT or UPDATE a row that makes their own email 'owner',
-- i.e. privilege escalation. It also gives every admin write access to the table
-- that defines what an admin is.
--
-- SAFETY — verified before applying
-- ---------------------------------
-- * admin_roles contains exactly one row and it is role='owner', so
--   public.check_is_owner() resolves for the real owner.
-- * Every application path uses the service-role client and therefore bypasses
--   RLS entirely: src/proxy.ts:66, src/lib/auth-db.ts:11,
--   src/features/users/role-actions.ts:55/101/137, src/app/admin/roles/page.tsx:24,
--   src/app/api/miniapp/init/route.ts:19, .../user/route.ts:16,
--   .../user/currency/route.ts:22. Admin gating cannot be lost by this change.
-- * public.check_is_owner() is already EXECUTE-able by `authenticated` — migration
--   20261007000009 re-allowed every function referenced by an existing policy,
--   and admin_roles_insert already referenced check_is_owner().
-- =============================================================================

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

-- Drop the current, escalation-capable set plus every historical variant any
-- earlier migration may have left behind on a partially-applied database.
DROP POLICY IF EXISTS "Admins can view and manage admin_roles" ON public.admin_roles;
DROP POLICY IF EXISTS "admin_roles_insert"                      ON public.admin_roles;
DROP POLICY IF EXISTS "admin_roles_update"                      ON public.admin_roles;
DROP POLICY IF EXISTS "admin_roles_delete"                      ON public.admin_roles;
DROP POLICY IF EXISTS "admin_roles_select"                      ON public.admin_roles;
DROP POLICY IF EXISTS "admin_roles_select_own"                  ON public.admin_roles;
DROP POLICY IF EXISTS "Authenticated users can read admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Owners can manage admin roles"           ON public.admin_roles;
DROP POLICY IF EXISTS "Allow read access for authenticated"     ON public.admin_roles;
DROP POLICY IF EXISTS "Allow manage for owners"                 ON public.admin_roles;

-- Reads: the owner, or the row that belongs to the caller's own JWT email.
-- Lower-cased on both sides because admin_roles.email is the sign-in identifier and
-- Supabase emails are not guaranteed to be stored with a stable case.
CREATE POLICY admin_roles_select_own
  ON public.admin_roles
  FOR SELECT
  TO authenticated
  USING (
    public.check_is_owner()
    OR (
      COALESCE(auth.jwt() ->> 'email', '') <> ''
      AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
    )
  );

-- Writes: owner only. WITH CHECK is stated explicitly on INSERT/UPDATE so a future
-- policy rewrite cannot silently reintroduce the escalation path.
CREATE POLICY admin_roles_insert
  ON public.admin_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.check_is_owner());

CREATE POLICY admin_roles_update
  ON public.admin_roles
  FOR UPDATE
  TO authenticated
  USING (public.check_is_owner())
  WITH CHECK (public.check_is_owner());

CREATE POLICY admin_roles_delete
  ON public.admin_roles
  FOR DELETE
  TO authenticated
  USING (public.check_is_owner());

-- Defence in depth: anon has no business here at all.
REVOKE ALL ON public.admin_roles FROM anon;
GRANT SELECT ON public.admin_roles TO authenticated;

-- ----------------------------------------------------------------------------
-- POST-CHECK 1 — exactly 4 rows, all TO authenticated.
-- ----------------------------------------------------------------------------
SELECT policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'admin_roles'
ORDER BY policyname;

-- POST-CHECK 2 — must return 0: no remaining policy that routes writes through
-- is_admin(), which is the escalation path.
SELECT policyname
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'admin_roles'
  AND cmd <> 'SELECT'
  AND (coalesce(qual, '') || coalesce(with_check, '')) ILIKE '%is_admin%';
