-- Manual sync of user stats to ensure total_spent_usd and spent_balance are correct
-- This handles historical data that might have been missed by the trigger

-- 1. First, ensure charge_usd is populated for all orders if it's 0 or NULL
-- We fallback to charge if it's already in USD, or just use charge as a best effort
UPDATE public.orders
SET charge_usd = charge
WHERE (charge_usd IS NULL OR charge_usd = 0) 
  AND (currency = 'USD' OR currency IS NULL);

-- 2. Update all users' stats based on their orders
-- We use the same logic as the trigger
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id FROM public.users LOOP
        UPDATE public.users u
        SET 
            total_spent_usd = (
                SELECT COALESCE(SUM(charge_usd), 0)
                FROM public.orders
                WHERE user_id = r.id 
                  AND status NOT IN ('cancelled', 'failed', 'refunded')
            ),
            spent_balance = (
                SELECT COALESCE(SUM(charge_usd), 0)
                FROM public.orders
                WHERE user_id = r.id 
                  AND status NOT IN ('cancelled', 'failed', 'refunded')
            ),
            order_count = (
                SELECT COUNT(*)
                FROM public.orders
                WHERE user_id = r.id
            )
        WHERE u.id = r.id;
    END LOOP;
END $$;

-- 3. Update loyalty tiers based on the new spent values
UPDATE public.users
SET loyalty_tier = CASE 
    WHEN total_spent_usd >= 500 THEN 'gold'::public.user_loyalty_tier
    WHEN total_spent_usd >= 100 THEN 'silver'::public.user_loyalty_tier
    ELSE 'bronze'::public.user_loyalty_tier
END;
