-- Fix case sensitivity in admin checks and ensure robust RLS
-- Date: 2026-01-12

-- 1. Redefine functions to be case-insensitive and more robust
CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE LOWER(email) = LOWER(auth.jwt() ->> 'email')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.check_is_owner()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE LOWER(email) = LOWER(auth.jwt() ->> 'email')
        AND role = 'owner'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. Fix admin_roles policies to allow users to see their own role
-- This prevents the "Access Denied" when the system tries to check if a logged-in user is an admin
DROP POLICY IF EXISTS "admin_roles_select" ON public.admin_roles;
DROP POLICY IF EXISTS "admin_roles_select_own" ON public.admin_roles;
CREATE POLICY "admin_roles_select_own" ON public.admin_roles
    FOR SELECT TO authenticated
    USING (LOWER(email) = LOWER(auth.jwt() ->> 'email') OR public.check_is_admin());

-- 3. Fix public access for Mini App (anon key)
-- These tables should be readable by anyone (anon) if they are active
-- This allows the standard client to work for catalog browsing

DROP POLICY IF EXISTS "Public can view platforms" ON public.platforms;
CREATE POLICY "Public can view platforms" ON public.platforms 
    FOR SELECT TO anon, authenticated 
    USING (is_active = true);

DROP POLICY IF EXISTS "Public can view categories" ON public.categories;
CREATE POLICY "Public can view categories" ON public.categories 
    FOR SELECT TO anon, authenticated 
    USING (is_active = true);

DROP POLICY IF EXISTS "Public can view active services" ON public.services;
CREATE POLICY "Public can view active services" ON public.services 
    FOR SELECT TO anon, authenticated 
    USING (is_active = true);

DROP POLICY IF EXISTS "settings_select" ON public.settings;
CREATE POLICY "settings_select" ON public.settings 
    FOR SELECT TO anon, authenticated 
    USING (true);

DROP POLICY IF EXISTS "fx_rates_select" ON public.fx_rates;
CREATE POLICY "fx_rates_select" ON public.fx_rates 
    FOR SELECT TO anon, authenticated 
    USING (true);

DROP POLICY IF EXISTS "Public can view active announcements" ON public.announcements;
CREATE POLICY "Public can view active announcements" ON public.announcements 
    FOR SELECT TO anon, authenticated 
    USING (is_active = true);

DROP POLICY IF EXISTS "Public can view active promos" ON public.promos;
CREATE POLICY "Public can view active promos" ON public.promos 
    FOR SELECT TO anon, authenticated 
    USING (is_active = true);

-- 4. Ensure users can see their own profile even if they aren't using Supabase Auth
-- Note: This is still tricky for anon, so for user-specific data, 
-- we still recommend the API route uses the admin client after verifying the Telegram hash.
-- However, we can allow anon to select from users IF they know the ID (not ideal, but helps with standard client)
-- A better way is to leave users/orders/tickets restricted and use the backend as the gatekeeper.
