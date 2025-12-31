-- Fix insecure announcements policy
DROP POLICY IF EXISTS "Admin manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements" ON public.announcements
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Enable RLS for remaining tables
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fx_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Admin policies for users
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for orders
CREATE POLICY "Admins can manage orders" ON public.orders
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for tickets
CREATE POLICY "Admins can manage tickets" ON public.tickets
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for ticket_messages
CREATE POLICY "Admins can manage ticket_messages" ON public.ticket_messages
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for transactions
CREATE POLICY "Admins can manage transactions" ON public.transactions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for notifications
CREATE POLICY "Admins can manage notifications" ON public.notifications
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for fx_rates
CREATE POLICY "Admins can manage fx_rates" ON public.fx_rates
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for settings
CREATE POLICY "Admins can manage settings" ON public.settings
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for referrals
CREATE POLICY "Admins can manage referrals" ON public.referrals
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Admin policies for audit_logs
CREATE POLICY "Admins can view audit_logs" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );

-- Public read for fx_rates (needed for Mini App currency conversion)
CREATE POLICY "Public read fx_rates" ON public.fx_rates
    FOR SELECT USING (true);

-- Public read for settings (needed for Mini App global config)
CREATE POLICY "Public read settings" ON public.settings
    FOR SELECT USING (true);
