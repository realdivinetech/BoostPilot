-- 1. Platforms Table
CREATE TABLE IF NOT EXISTS public.platforms (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    markup_pct NUMERIC(5, 2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Categories Table (linked to Platforms)
CREATE TABLE IF NOT EXISTS public.categories (
    id SERIAL PRIMARY KEY,
    platform_id INT REFERENCES public.platforms(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    markup_pct NUMERIC(5, 2) DEFAULT 0.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(platform_id, name)
);

-- 3. Update Providers Table
ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS markup_pct NUMERIC(5, 2) DEFAULT 0.00;

-- 4. Update Services Table
-- Fix provider deletion (cascading)
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS services_provider_id_fkey;
ALTER TABLE public.services 
    ADD CONSTRAINT services_provider_id_fkey 
    FOREIGN KEY (provider_id) 
    REFERENCES public.providers(id) 
    ON DELETE CASCADE;

-- Add Platform and Category relations
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS platform_id INT REFERENCES public.platforms(id) ON DELETE SET NULL;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS category_id INT REFERENCES public.categories(id) ON DELETE SET NULL;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS delivery_time TEXT;

-- Enable RLS for new tables
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Admin policies for Platforms
CREATE POLICY "Admins can do everything on platforms" ON public.platforms
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'))
    WITH CHECK (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'));

-- Admin policies for Categories
CREATE POLICY "Admins can do everything on categories" ON public.categories
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'))
    WITH CHECK (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'));

-- Public read access for Mini App (if needed, but usually via RPC or specific policies)
CREATE POLICY "Public can view active platforms" ON public.platforms
    FOR SELECT TO anon, authenticated
    USING (is_active = true);

CREATE POLICY "Public can view active categories" ON public.categories
    FOR SELECT TO anon, authenticated
    USING (is_active = true);
