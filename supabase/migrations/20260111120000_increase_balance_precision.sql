-- Migration to increase precision for balance and transaction amounts
-- This ensures that small orders (e.g. $0.005) correctly deduct from user balance.

-- 1. Increase precision for users table
ALTER TABLE public.users ALTER COLUMN balance TYPE NUMERIC(15, 6);
ALTER TABLE public.users ALTER COLUMN spent_balance TYPE NUMERIC(15, 6);

-- 2. Increase precision for transactions table
ALTER TABLE public.transactions ALTER COLUMN amount TYPE NUMERIC(15, 6);

-- 3. Increase precision for provider_balance in providers table (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'providers' AND column_name = 'provider_balance') THEN
        ALTER TABLE public.providers ALTER COLUMN provider_balance TYPE NUMERIC(15, 6);
    END IF;
END $$;
