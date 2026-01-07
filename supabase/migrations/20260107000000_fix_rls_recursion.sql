-- 1. Create SECURITY DEFINER functions to check roles without recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
        AND role = 'owner'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Update admin_roles policies
DROP POLICY IF EXISTS "Owners can manage admin roles" ON public.admin_roles;
CREATE POLICY "Owners can manage admin roles" ON public.admin_roles
    FOR ALL TO authenticated
    USING (is_owner());

-- 3. Update all other tables to use is_admin()
-- announcements
DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements" ON public.announcements
    FOR ALL USING (is_admin());

-- users
DROP POLICY IF EXISTS "Admins can manage users" ON public.users;
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL USING (is_admin());

-- orders
DROP POLICY IF EXISTS "Admins can manage orders" ON public.orders;
CREATE POLICY "Admins can manage orders" ON public.orders
    FOR ALL USING (is_admin());

-- tickets
DROP POLICY IF EXISTS "Admins can manage tickets" ON public.tickets;
CREATE POLICY "Admins can manage tickets" ON public.tickets
    FOR ALL USING (is_admin());

-- ticket_messages
DROP POLICY IF EXISTS "Admins can manage ticket_messages" ON public.ticket_messages;
CREATE POLICY "Admins can manage ticket_messages" ON public.ticket_messages
    FOR ALL USING (is_admin());

-- transactions
DROP POLICY IF EXISTS "Admins can manage transactions" ON public.transactions;
CREATE POLICY "Admins can manage transactions" ON public.transactions
    FOR ALL USING (is_admin());

-- notifications
DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;
CREATE POLICY "Admins can manage notifications" ON public.notifications
    FOR ALL USING (is_admin());

-- fx_rates
DROP POLICY IF EXISTS "Admins can manage fx_rates" ON public.fx_rates;
CREATE POLICY "Admins can manage fx_rates" ON public.fx_rates
    FOR ALL USING (is_admin());

-- settings
DROP POLICY IF EXISTS "Admins can manage settings" ON public.settings;
CREATE POLICY "Admins can manage settings" ON public.settings
    FOR ALL USING (is_admin());

-- referrals
DROP POLICY IF EXISTS "Admins can manage referrals" ON public.referrals;
CREATE POLICY "Admins can manage referrals" ON public.referrals
    FOR ALL USING (is_admin());

-- audit_logs
DROP POLICY IF EXISTS "Admins can view audit_logs" ON public.audit_logs;
CREATE POLICY "Admins can view audit_logs" ON public.audit_logs
    FOR SELECT USING (is_admin());

-- services
DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
CREATE POLICY "Admins can manage services" ON public.services
    FOR ALL USING (is_admin());

-- providers
DROP POLICY IF EXISTS "Admins can manage providers" ON public.providers;
CREATE POLICY "Admins can manage providers" ON public.providers
    FOR ALL USING (is_admin());

-- promos
DROP POLICY IF EXISTS "Admins can manage promos" ON public.promos;
CREATE POLICY "Admins can manage promos" ON public.promos
    FOR ALL USING (is_admin());

-- platforms
DROP POLICY IF EXISTS "Admins can do everything on platforms" ON public.platforms;
CREATE POLICY "Admins can do everything on platforms" ON public.platforms
    FOR ALL TO authenticated
    USING (is_admin());

-- categories
DROP POLICY IF EXISTS "Admins can do everything on categories" ON public.categories;
CREATE POLICY "Admins can do everything on categories" ON public.categories
    FOR ALL TO authenticated
    USING (is_admin());

-- order_audit_logs
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.order_audit_logs;
CREATE POLICY "Admins can view audit logs" ON public.order_audit_logs
    FOR SELECT TO authenticated
    USING (is_admin());
