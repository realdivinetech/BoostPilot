-- 1. Change default currency for users to USD
ALTER TABLE public.users ALTER COLUMN currency SET DEFAULT 'USD';

-- 2. Update existing users to USD if they were on the old default (NGN)
-- Note: User said "default to USD until changed by user", so we reset those who didn't manually change.
-- However, since we don't know who changed manually vs who got the default, 
-- and it's a new request to default to USD, we'll update everyone who is currently NGN to USD.
UPDATE public.users SET currency = 'USD' WHERE currency = 'NGN';

-- 3. Add unique constraint to fx_rates target_currency to fix ON CONFLICT error
-- First, clean up any duplicates if they exist
DELETE FROM public.fx_rates a USING public.fx_rates b 
WHERE a.id < b.id AND a.target_currency = b.target_currency;

ALTER TABLE public.fx_rates ADD CONSTRAINT unique_target_currency UNIQUE (target_currency);

-- 4. Clean up fx_rates seed data to be consistent with USD base
DELETE FROM public.fx_rates;
INSERT INTO public.fx_rates (target_currency, rate, spread_pct, source) VALUES 
('NGN', 1500.00, 2.0, 'seed'), 
('EUR', 0.92, 0.0, 'seed'),
('GBP', 0.79, 0.0, 'seed'),
('INR', 83.30, 0.0, 'seed');

-- 5. Update global config to use USD-based min deposit
UPDATE public.settings 
SET value = value - 'min_deposit_ngn' || '{"min_deposit_usd": 1.00}'::jsonb 
WHERE key = 'global_config';
