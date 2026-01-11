-- Final Database Sync: Add missing columns and standardize naming
DO $$ BEGIN
    -- Add order_count to users
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'order_count') THEN
        ALTER TABLE public.users ADD COLUMN order_count INTEGER DEFAULT 0;
    END IF;

    -- Add updated_at to users
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'updated_at') THEN
        ALTER TABLE public.users ADD COLUMN updated_at TIMESTAMPTZ DEFAULT NOW();
    END IF;

    -- Add provider_id to orders
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'provider_id') THEN
        ALTER TABLE public.orders ADD COLUMN provider_id INTEGER REFERENCES public.providers(id) ON DELETE SET NULL;
    END IF;

    -- Standardize promos table (Add is_active if it doesn't exist, map from active)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'is_active') THEN
        ALTER TABLE public.promos ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
        UPDATE public.promos SET is_active = active WHERE active IS NOT NULL;
    END IF;

    -- Add missing columns to promos to match full_schema
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'type') THEN
        ALTER TABLE public.promos ADD COLUMN type public.promo_discount_type;
        UPDATE public.promos SET type = CASE WHEN discount_type = 'percent' THEN 'percent'::public.promo_discount_type ELSE 'fixed'::public.promo_discount_type END;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'discount_value') THEN
        ALTER TABLE public.promos ADD COLUMN discount_value NUMERIC(15, 6) DEFAULT 0.00;
        UPDATE public.promos SET discount_value = value;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'expires_at') THEN
        ALTER TABLE public.promos ADD COLUMN expires_at TIMESTAMPTZ;
        UPDATE public.promos SET expires_at = ends_at;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'per_user_limit') THEN
        ALTER TABLE public.promos ADD COLUMN per_user_limit INTEGER DEFAULT 1;
    END IF;

    -- Add icon to services if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'services' AND column_name = 'icon') THEN
        ALTER TABLE public.services ADD COLUMN icon TEXT;
    END IF;

END $$;

-- Update full_schema.sql to match the most recent logic
-- (This will be done via SearchReplace in the next step)
