-- Migration: Recalculate Stats for all users
-- Date: 2026-01-15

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
            ) - (
                SELECT COALESCE(SUM(
                    CASE 
                        WHEN t.currency = 'USD' OR t.currency IS NULL THEN t.amount
                        ELSE t.amount / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = t.currency LIMIT 1), 1)
                    END
                ), 0)
                FROM public.transactions t
                WHERE t.user_id = r.id 
                  AND t.type = 'refund'
                  AND (t.metadata->>'order_id') IS NOT NULL
                  AND EXISTS (
                    SELECT 1 
                    FROM public.orders o2 
                    WHERE o2.id::text = t.metadata->>'order_id' 
                      AND o2.user_id = r.id
                      AND o2.status NOT IN ('cancelled', 'failed', 'refunded')
                  )
            ),
            spent_balance = (
                SELECT COALESCE(SUM(charge_usd), 0)
                FROM public.orders
                WHERE user_id = r.id 
                  AND status NOT IN ('cancelled', 'failed', 'refunded')
            ) - (
                SELECT COALESCE(SUM(
                    CASE 
                        WHEN t.currency = 'USD' OR t.currency IS NULL THEN t.amount
                        ELSE t.amount / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = t.currency LIMIT 1), 1)
                    END
                ), 0)
                FROM public.transactions t
                WHERE t.user_id = r.id 
                  AND t.type = 'refund'
                  AND (t.metadata->>'order_id') IS NOT NULL
                  AND EXISTS (
                    SELECT 1 
                    FROM public.orders o2 
                    WHERE o2.id::text = t.metadata->>'order_id' 
                      AND o2.user_id = r.id
                      AND o2.status NOT IN ('cancelled', 'failed', 'refunded')
                  )
            ),
            order_count = (
                SELECT COUNT(*)
                FROM public.orders
                WHERE user_id = r.id 
                  AND status NOT IN ('cancelled', 'failed', 'refunded')
            ),
            updated_at = NOW()
        WHERE u.id = r.id;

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
