-- Migration to fix ALL remaining admin RLS policies using security definer functions
-- This prevents infinite recursion and improves performance across the admin panel
-- Date: 2026-01-08

-- 1. Announcements
DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
DROP POLICY IF EXISTS "Admin manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements" ON public.announcements
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 2. Users
DROP POLICY IF EXISTS "Admins can manage users" ON public.users;
DROP POLICY IF EXISTS "Admins can view users" ON public.users;
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 3. Orders
DROP POLICY IF EXISTS "Admins can manage orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can view orders" ON public.orders;
CREATE POLICY "Admins can manage orders" ON public.orders
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 4. Tickets
DROP POLICY IF EXISTS "Admins can manage tickets" ON public.tickets;
CREATE POLICY "Admins can manage tickets" ON public.tickets
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 5. Ticket Messages
DROP POLICY IF EXISTS "Admins can manage ticket_messages" ON public.ticket_messages;
CREATE POLICY "Admins can manage ticket_messages" ON public.ticket_messages
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 6. Settings
DROP POLICY IF EXISTS "Admins can manage settings" ON public.settings;
CREATE POLICY "Admins can manage settings" ON public.settings
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 7. Promos
DROP POLICY IF EXISTS "Admins can manage promos" ON public.promos;
CREATE POLICY "Admins can manage promos" ON public.promos
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 8. Referrals
DROP POLICY IF EXISTS "Admins can manage referrals" ON public.referrals;
CREATE POLICY "Admins can manage referrals" ON public.referrals
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 9. Platforms
DROP POLICY IF EXISTS "Admins can manage platforms" ON public.platforms;
CREATE POLICY "Admins can manage platforms" ON public.platforms
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 10. Categories
DROP POLICY IF EXISTS "Admins can manage categories" ON public.categories;
CREATE POLICY "Admins can manage categories" ON public.categories
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 11. Transactions (Admin view)
DROP POLICY IF EXISTS "Admins can view transactions" ON public.transactions;
CREATE POLICY "Admins can view transactions" ON public.transactions
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 12. Order Audit Logs
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.order_audit_logs;
CREATE POLICY "Admins can view audit logs" ON public.order_audit_logs
    FOR ALL TO authenticated
    USING (public.check_is_admin());

-- 13. Audit Logs (General)
DROP POLICY IF EXISTS "Admins can view general audit logs" ON public.audit_logs;
CREATE POLICY "Admins can view general audit logs" ON public.audit_logs
    FOR ALL TO authenticated
    USING (public.check_is_admin());
