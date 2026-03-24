
-- Create announcement_views table to track which users have seen which announcements
CREATE TABLE IF NOT EXISTS public.announcement_views (
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, announcement_id)
);

-- Enable RLS
ALTER TABLE public.announcement_views ENABLE ROW LEVEL SECURITY;

-- Users can read their own views
CREATE POLICY "Users can read their own announcement views" ON public.announcement_views
    FOR SELECT USING (auth.uid() = user_id);

-- Users can insert their own views
CREATE POLICY "Users can insert their own announcement views" ON public.announcement_views
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Admin can manage all views
CREATE POLICY "Admin manage announcement views" ON public.announcement_views
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin')
        )
    );

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_announcement_views_user_id ON public.announcement_views(user_id);
