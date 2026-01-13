-- Migration: Backfill charge_usd and Sync User Stats
-- Date: 2026-01-13
-- Description: Backfills missing charge_usd values in orders table and recalculates user lifetime stats.

-- 1. Ensure fx_rates are seeded correctly for backfill
-- Using 1500 for NGN as per previous migrations and system state
INSERT INTO public.fx_rates (target_currency, rate, spread_pct, is_manual) VALUES 
('NGN', 1500.00, 0.0, false),
('EUR', 0.92, 0.0, false)
ON CONFLICT (target_currency) DO UPDATE 
SET rate = EXCLUDED.rate WHERE public.fx_rates.is_manual = false;

-- 2. Backfill charge_usd for existing orders
-- If currency is USD, charge_usd = charge
-- If currency is something else, use the current fx_rate to approximate
-- We use a subquery to get the rate for the specific currency
UPDATE public.orders o
SET charge_usd = CASE 
    WHEN o.currency = 'USD' OR o.currency IS NULL THEN o.charge
    ELSE o.charge / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = o.currency), 1)
END
WHERE (o.charge_usd IS NULL OR o.charge_usd = 0) AND o.charge > 0;

-- 3. Sync existing users stats again to reflect the backfilled charge_usd
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id FROM public.users LOOP
        UPDATE public.users u
        SET 
            total_spent_usd = (SELECT COALESCE(SUM(charge_usd), 0) FROM public.orders WHERE user_id = u.id AND status NOT IN ('cancelled', 'failed', 'refunded', 'error')),
            spent_balance = (SELECT COALESCE(SUM(charge_usd), 0) FROM public.orders WHERE user_id = u.id AND status NOT IN ('cancelled', 'failed', 'refunded', 'error')),
            order_count = (SELECT COUNT(*) FROM public.orders WHERE user_id = u.id AND status NOT IN ('cancelled', 'failed', 'refunded', 'error'))
        WHERE u.id = r.id;

        -- Update loyalty tier based on the new total_spent_usd
        UPDATE public.users u
        SET loyalty_tier = CASE 
            WHEN total_spent_usd >= 1000 THEN 'gold'::public.user_loyalty_tier
            WHEN total_spent_usd >= 250 THEN 'silver'::public.user_loyalty_tier
            ELSE 'bronze'::public.user_loyalty_tier
        END
        WHERE u.id = r.id;
    END LOOP;
END;
$$;

COMMENT ON TABLE public.orders IS 'Backfilled charge_usd on 2026-01-13 to fix 0.00 display issues.';
