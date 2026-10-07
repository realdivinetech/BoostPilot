-- =============================================================================
-- DRAFT_S2 — harden public.admin_roles against self-escalation
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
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
-- and FOR ALL with USING but no WITH CHECK ... USING is applied as the check for
-- inserts too. Such an admin can INSERT or UPDATE a row that makes their own email
-- 'owner', i.e. privilege escalation.
--
-- It also grants every admin write access to the table that defines what an admin is.
--
-- FIX
-- ---
-- Keep reads for "your own row" plus the owner. Restrict every write to the owner
-- only, and drop every superseded policy so the table has a single, auditable set.
--
-- NOTE: public.check_is_owner() / public.check_is_admin() are themselves on the S3
-- list (SECURITY DEFINER without SET search_path). Review DRAFT_S3 together with this.

BEGIN;

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

-- Drop the current, escalation-capable set plus every historical variant that any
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

-- Defence in depth: anon has no business here at all, and the service/owner paths
-- read this table through the service-role client (src/app/api/miniapp/init/route.ts),
-- not through the anon key.
REVOKE ALL ON public.admin_roles FROM anon;
GRANT SELECT ON public.admin_roles TO authenticated;

COMMIT;

-- =============================================================================
-- VERIFICATION
-- =============================================================================
-- Expected: exactly 4 rows, all with roles = 'SELECT' / 'INSERT' / 'UPDATE' / 'DELETE'
-- and all qualified to the `authenticated` role.
--
-- SELECT policyname, cmd, roles, qual, with_check
--   FROM pg_policies
--  WHERE schemaname = 'public' AND tablename = 'admin_roles'
--  ORDER BY policyname;
--
-- Must return 0:
-- SELECT count(*) FROM pg_policies
--  WHERE schemaname = 'public' AND tablename = 'admin_roles'
--    AND (coalesce(qual, '') || coalesce(with_check, '')) ILIKE '%is_admin%';
