-- Add is_active column to platforms and categories if they don't exist
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'platforms' AND column_name = 'is_active') THEN
        ALTER TABLE public.platforms ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'categories' AND column_name = 'is_active') THEN
        ALTER TABLE public.categories ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;
END $$;

-- Update Policies to check for is_active
DROP POLICY IF EXISTS "Public can view platforms" ON public.platforms;
CREATE POLICY "Public can view platforms" ON public.platforms FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "Public can view categories" ON public.categories;
CREATE POLICY "Public can view categories" ON public.categories FOR SELECT USING (is_active = true);
