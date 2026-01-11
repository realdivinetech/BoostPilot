-- DB Catch-up Part 1: Structural changes
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'platforms' AND column_name = 'markup_pct') THEN
        ALTER TABLE public.platforms ADD COLUMN markup_pct NUMERIC(5, 2) DEFAULT 0.00;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'categories' AND column_name = 'markup_pct') THEN
        ALTER TABLE public.categories ADD COLUMN markup_pct NUMERIC(5, 2) DEFAULT 0.00;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'providers' AND column_name = 'markup_pct') THEN
        ALTER TABLE public.providers ADD COLUMN markup_pct NUMERIC(5, 2) DEFAULT 0.00;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'fx_rates' AND column_name = 'spread_pct') THEN
        ALTER TABLE public.fx_rates ADD COLUMN spread_pct NUMERIC(5, 2) DEFAULT 0.00;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'charge_usd') THEN
        ALTER TABLE public.orders ADD COLUMN charge_usd NUMERIC(15, 6) DEFAULT 0.00;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'remaining') THEN
        ALTER TABLE public.orders ADD COLUMN remaining INTEGER DEFAULT 0;
    END IF;
END $$;

ALTER TABLE public.users ALTER COLUMN balance TYPE NUMERIC(15, 6);
ALTER TABLE public.users ALTER COLUMN spent_balance TYPE NUMERIC(15, 6);
ALTER TABLE public.users ALTER COLUMN total_spent_usd TYPE NUMERIC(15, 6);
ALTER TABLE public.orders ALTER COLUMN cost TYPE NUMERIC(15, 6);
ALTER TABLE public.orders ALTER COLUMN charge TYPE NUMERIC(15, 6);
ALTER TABLE public.orders ALTER COLUMN charge_usd TYPE NUMERIC(15, 6);
ALTER TABLE public.orders ALTER COLUMN discount_amount TYPE NUMERIC(15, 6);
ALTER TABLE public.transactions ALTER COLUMN amount TYPE NUMERIC(15, 6);
