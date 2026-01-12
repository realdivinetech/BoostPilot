-- Migration: Add missing updated_at column to users and transactions
-- Date: 2026-01-12

-- 1. Add updated_at to users
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Add updated_at to transactions
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 3. Update existing rows
UPDATE public.users SET updated_at = created_at WHERE updated_at IS NULL;
UPDATE public.transactions SET updated_at = created_at WHERE updated_at IS NULL;

-- 4. Add trigger to users for updated_at
DROP TRIGGER IF EXISTS tr_users_updated_at ON public.users;
CREATE TRIGGER tr_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Add trigger to transactions for updated_at
DROP TRIGGER IF EXISTS tr_transactions_updated_at ON public.transactions;
CREATE TRIGGER tr_transactions_updated_at
    BEFORE UPDATE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();
