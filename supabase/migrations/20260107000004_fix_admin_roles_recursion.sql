-- Fix infinite recursion in admin_roles RLS policies
-- This occurs when a policy on admin_roles queries admin_roles using EXISTS

-- 1. Create a security definer function to check if the current user is an owner
-- Security definer functions run with the privileges of the creator (postgres), 
-- bypassing RLS for the tables they query.
CREATE OR REPLACE FUNCTION public.is_admin_owner()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
        AND role = 'owner'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create a security definer function to check if the current user is an admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Drop old recursive policies
DROP POLICY IF EXISTS "Owners can manage admin roles" ON public.admin_roles;
DROP POLICY IF EXISTS "Authenticated users can read admin roles" ON public.admin_roles;

-- 4. Re-create policies using the non-recursive functions
CREATE POLICY "Owners can manage admin roles" ON public.admin_roles
    FOR ALL TO authenticated
    USING (public.is_admin_owner());

CREATE POLICY "Authenticated users can read admin roles" ON public.admin_roles
    FOR SELECT TO authenticated
    USING (true); -- This one was already fine but good to keep clean

-- 5. Fix policies on other tables that might be recursive
-- For media_library (from previous migration)
DROP POLICY IF EXISTS "Admins can do everything on media_library" ON public.media_library;
CREATE POLICY "Admins can do everything on media_library" ON public.media_library
    FOR ALL TO authenticated
    USING (public.is_admin());
