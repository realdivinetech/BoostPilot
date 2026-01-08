-- Final migration to fix RLS recursion once and for all
-- Date: 2026-01-08

-- 1. Redefine functions to be more robust
CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS boolean AS $$
BEGIN
    -- Use a subquery with no RLS if possible, but SECURITY DEFINER already does that
    -- if the function owner has bypassrls or is the table owner.
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.check_is_owner()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
        AND role = 'owner'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. Fix admin_roles policies - THIS IS THE KEY
-- We MUST separate SELECT from other operations to prevent recursion
ALTER TABLE public.admin_roles DISABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow read access for authenticated" ON public.admin_roles;
DROP POLICY IF EXISTS "Allow manage for owners" ON public.admin_roles;
DROP POLICY IF EXISTS "Owners can manage admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Authenticated users can read admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Admins can view admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Anyone can view admin roles" ON public.admin_roles;

-- Re-enable RLS
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

-- Policy for reading: Always true for authenticated users. 
-- Since it's only for SELECT, it won't be used by INSERT/UPDATE/DELETE
CREATE POLICY "admin_roles_select" ON public.admin_roles
    FOR SELECT TO authenticated
    USING (true);

-- Policy for modifications: Only owners. 
-- By using FOR INSERT, FOR UPDATE, FOR DELETE instead of FOR ALL, 
-- we ensure these policies are not triggered during a SELECT operation.
CREATE POLICY "admin_roles_insert" ON public.admin_roles
    FOR INSERT TO authenticated
    WITH CHECK (public.check_is_owner());

CREATE POLICY "admin_roles_update" ON public.admin_roles
    FOR UPDATE TO authenticated
    USING (public.check_is_owner())
    WITH CHECK (public.check_is_owner());

CREATE POLICY "admin_roles_delete" ON public.admin_roles
    FOR DELETE TO authenticated
    USING (public.check_is_owner());

-- 3. Ensure other critical tables are also using non-recursive policies
-- Settings
DROP POLICY IF EXISTS "Admins can manage settings" ON public.settings;
DROP POLICY IF EXISTS "Public read settings" ON public.settings;

CREATE POLICY "settings_select" ON public.settings
    FOR SELECT USING (true);

CREATE POLICY "settings_manage" ON public.settings
    FOR ALL TO authenticated
    USING (public.check_is_admin())
    WITH CHECK (public.check_is_admin());

-- FX Rates
DROP POLICY IF EXISTS "Admins can manage fx_rates" ON public.fx_rates;
DROP POLICY IF EXISTS "Public read fx_rates" ON public.fx_rates;

CREATE POLICY "fx_rates_select" ON public.fx_rates
    FOR SELECT USING (true);

CREATE POLICY "fx_rates_manage" ON public.fx_rates
    FOR ALL TO authenticated
    USING (public.check_is_admin())
    WITH CHECK (public.check_is_admin());
