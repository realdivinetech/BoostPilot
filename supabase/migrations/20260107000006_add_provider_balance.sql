-- Migration: Add provider balance fields and history table
-- Date: 2026-01-07

-- 1. Add balance fields to providers table
ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS balance NUMERIC(15, 2) DEFAULT 0.00;
ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS balance_currency TEXT DEFAULT 'USD';
ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Create provider_balances table for historical tracking
CREATE TABLE IF NOT EXISTS public.provider_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id INT REFERENCES public.providers(id) ON DELETE CASCADE,
    balance NUMERIC(15, 2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    fetched_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create index for performance
CREATE INDEX IF NOT EXISTS idx_provider_balances_provider_id ON public.provider_balances(provider_id);
CREATE INDEX IF NOT EXISTS idx_provider_balances_fetched_at ON public.provider_balances(fetched_at);

-- 4. Enable RLS
ALTER TABLE public.provider_balances ENABLE ROW LEVEL SECURITY;

-- 5. Admin policies for provider_balances
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins can view provider balances' AND tablename = 'provider_balances') THEN
        CREATE POLICY "Admins can view provider balances" ON public.provider_balances
            FOR SELECT TO authenticated
            USING (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'));
    END IF;
END $$;
