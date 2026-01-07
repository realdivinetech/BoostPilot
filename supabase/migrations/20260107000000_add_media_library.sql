-- Migration to add Media Library
CREATE TABLE IF NOT EXISTS public.media_library (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_type TEXT,
    file_size INTEGER,
    width INTEGER,
    height INTEGER,
    alt_text TEXT,
    uploaded_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.media_library ENABLE ROW LEVEL SECURITY;

-- Admin policies for media_library
CREATE POLICY "Admins can do everything on media_library" ON public.media_library
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'))
    WITH CHECK (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'));

-- Public read access for media (if needed)
CREATE POLICY "Public can view media" ON public.media_library
    FOR SELECT TO anon, authenticated
    USING (true);

-- Storage Bucket Setup (This usually needs to be done via Supabase Dashboard or API)
-- We'll assume the 'media' bucket exists or provide instructions.
-- For the sake of this task, we will handle storage via the client/server actions.
