-- Cleanup legacy promo fields and standardize schema
DO $$ BEGIN
    -- 1. Ensure new columns exist in promos (if not already added by 20260111200000_db_final_sync.sql)
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'is_active') THEN
        ALTER TABLE public.promos ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'type') THEN
        ALTER TABLE public.promos ADD COLUMN type public.promo_discount_type DEFAULT 'fixed';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'discount_value') THEN
        ALTER TABLE public.promos ADD COLUMN discount_value NUMERIC(15, 6) DEFAULT 0.00;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'expires_at') THEN
        ALTER TABLE public.promos ADD COLUMN expires_at TIMESTAMPTZ;
    END IF;

    -- 2. Drop legacy columns if they exist
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'active') THEN
        ALTER TABLE public.promos DROP COLUMN active;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'discount_type') THEN
        ALTER TABLE public.promos DROP COLUMN discount_type;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'value') THEN
        ALTER TABLE public.promos DROP COLUMN value;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'ends_at') THEN
        ALTER TABLE public.promos DROP COLUMN ends_at;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'promos' AND column_name = 'starts_at') THEN
        ALTER TABLE public.promos DROP COLUMN starts_at;
    END IF;

END $$;
