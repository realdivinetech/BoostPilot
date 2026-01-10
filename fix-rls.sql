-- Check existing policies
SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM
    pg_policies
WHERE
    schemaname = 'public'
    AND tablename IN ('services', 'categories', 'platforms', 'orders');

-- Ensure public access for platforms, categories, and services
-- We want them to be readable by anyone so the MiniApp works correctly

-- Platforms
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'platforms' AND policyname = 'Allow public read access') THEN
        CREATE POLICY "Allow public read access" ON "public"."platforms"
        AS PERMISSIVE FOR SELECT
        TO public
        USING (true);
    END IF;
END $$;

-- Categories
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'categories' AND policyname = 'Allow public read access') THEN
        CREATE POLICY "Allow public read access" ON "public"."categories"
        AS PERMISSIVE FOR SELECT
        TO public
        USING (true);
    END IF;
END $$;

-- Services
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'services' AND policyname = 'Allow public read access') THEN
        CREATE POLICY "Allow public read access" ON "public"."services"
        AS PERMISSIVE FOR SELECT
        TO public
        USING (true);
    END IF;
END $$;

-- Orders (should be user-specific, but let's check)
-- Orders policy should be something like: auth.uid() = user_id
