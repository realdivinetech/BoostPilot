CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_total_spent_usd NUMERIC(15, 6);
    v_order_count INTEGER;
    v_new_tier public.user_loyalty_tier;
    v_user_id UUID;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_user_id := OLD.user_id;
    ELSE
        v_user_id := NEW.user_id;
    END IF;

    WITH o AS (
        SELECT COALESCE(SUM(charge_usd), 0) AS total_charge_usd, COUNT(*) AS order_count
        FROM public.orders
        WHERE user_id = v_user_id 
          AND status NOT IN ('cancelled', 'failed', 'refunded')
    ),
    r AS (
        SELECT COALESCE(SUM(
            CASE 
                WHEN t.currency = 'USD' OR t.currency IS NULL THEN t.amount
                ELSE t.amount / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = t.currency LIMIT 1), 1)
            END
        ), 0) AS total_refund_usd
        FROM public.transactions t
        WHERE t.user_id = v_user_id 
          AND t.type = 'refund'
          AND (t.metadata->>'order_id') IS NOT NULL
          AND EXISTS (
            SELECT 1 
            FROM public.orders o2 
            WHERE o2.id::text = t.metadata->>'order_id' 
              AND o2.user_id = v_user_id
              AND o2.status NOT IN ('cancelled', 'failed', 'refunded')
          )
    )
    SELECT o.total_charge_usd - r.total_refund_usd, o.order_count
    INTO v_total_spent_usd, v_order_count
    FROM o CROSS JOIN r;

    v_new_tier := CASE 
        WHEN v_total_spent_usd >= 1000 THEN 'gold'::public.user_loyalty_tier
        WHEN v_total_spent_usd >= 250 THEN 'silver'::public.user_loyalty_tier
        ELSE 'bronze'::public.user_loyalty_tier
    END;

    UPDATE public.users
    SET 
        total_spent_usd = v_total_spent_usd,
        spent_balance = v_total_spent_usd,
        order_count = v_order_count,
        loyalty_tier = v_new_tier,
        updated_at = NOW()
    WHERE id = v_user_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id FROM public.users LOOP
        WITH o AS (
            SELECT COALESCE(SUM(charge_usd), 0) AS total_charge_usd, COUNT(*) AS order_count
            FROM public.orders
            WHERE user_id = r.id 
              AND status NOT IN ('cancelled', 'failed', 'refunded')
        ),
        ref AS (
            SELECT COALESCE(SUM(
                CASE 
                    WHEN t.currency = 'USD' OR t.currency IS NULL THEN t.amount
                    ELSE t.amount / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = t.currency LIMIT 1), 1)
                END
            ), 0) AS total_refund_usd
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
        )
        UPDATE public.users u
        SET 
            total_spent_usd = (SELECT o.total_charge_usd - ref.total_refund_usd FROM o CROSS JOIN ref),
            spent_balance = (SELECT o.total_charge_usd - ref.total_refund_usd FROM o CROSS JOIN ref),
            order_count = (SELECT o.order_count FROM o)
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
