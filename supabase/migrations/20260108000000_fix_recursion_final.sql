-- Migration to fix infinite recursion in admin_roles RLS policies
-- Date: 2026-01-08

-- 1. Create security definer functions with explicit search path
CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS boolean AS $$
DECLARE
    is_admin_user boolean;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
    ) INTO is_admin_user;
    RETURN is_admin_user;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.check_is_owner()
RETURNS boolean AS $$
DECLARE
    is_owner_user boolean;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
        AND role = 'owner'
    ) INTO is_owner_user;
    RETURN is_owner_user;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. Drop ALL known policies on admin_roles to start fresh
DROP POLICY IF EXISTS "Owners can manage admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Authenticated users can read admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Admins can view admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Anyone can view admin roles" ON public.admin_roles;

-- 3. Create clean, non-recursive policies for admin_roles
-- Anyone authenticated can READ (needed for login/middleware)
CREATE POLICY "Allow read access for authenticated" ON public.admin_roles
    FOR SELECT TO authenticated
    USING (true);

-- ONLY owners can INSERT/UPDATE/DELETE
CREATE POLICY "Allow manage for owners" ON public.admin_roles
    FOR ALL TO authenticated
    USING (public.check_is_owner())
    WITH CHECK (public.check_is_owner());

-- 4. Fix other tables that might be using the old recursive logic
-- Services
DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
CREATE POLICY "Admins can manage services" ON public.services
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- Providers
DROP POLICY IF EXISTS "Admins can manage providers" ON public.providers;
CREATE POLICY "Admins can manage providers" ON public.providers
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- FX Rates (User mentioned fx refresh)
DROP POLICY IF EXISTS "Admins can manage fx_rates" ON public.fx_rates;
CREATE POLICY "Admins can manage fx_rates" ON public.fx_rates
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- Media Library
DROP POLICY IF EXISTS "Admins can do everything on media_library" ON public.media_library;
CREATE POLICY "Admins can do everything on media_library" ON public.media_library
    FOR ALL TO authenticated
    USING (public.check_is_admin());
