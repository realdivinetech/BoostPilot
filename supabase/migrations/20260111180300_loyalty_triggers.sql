-- DB Catch-up Part 2c: Loyalty Triggers and Logic
DO $$
BEGIN
    -- 1. update_user_loyalty_and_stats
    DROP FUNCTION IF EXISTS public.update_user_loyalty_and_stats() CASCADE;

    EXECUTE $func$
    CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
    RETURNS TRIGGER AS $body$
    DECLARE
        v_total_spent_usd NUMERIC(15, 6);
        v_order_count INTEGER;
        v_new_tier public.user_loyalty_tier;
        v_current_tier public.user_loyalty_tier;
    BEGIN
        -- Calculate total spent in USD using the pre-calculated charge_usd from orders
        SELECT COALESCE(SUM(charge_usd), 0), COUNT(*)
        INTO v_total_spent_usd, v_order_count
        FROM public.orders
        WHERE user_id = NEW.user_id AND status NOT IN ('cancelled', 'failed', 'refunded');

        -- Get current tier
        SELECT loyalty_tier INTO v_current_tier FROM public.users WHERE id = NEW.user_id;

        -- Determine new tier based on USD spent
        v_new_tier := CASE 
            WHEN v_total_spent_usd >= 500 THEN 'gold'::public.user_loyalty_tier
            WHEN v_total_spent_usd >= 100 THEN 'silver'::public.user_loyalty_tier
            ELSE 'bronze'::public.user_loyalty_tier
        END;

        -- Update user stats and tier
        UPDATE public.users
        SET 
            total_spent_usd = v_total_spent_usd,
            order_count = v_order_count,
            loyalty_tier = v_new_tier,
            updated_at = NOW()
        WHERE id = NEW.user_id;

        RETURN NEW;
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;
    $func$;

    -- 2. Re-attach triggers
    DROP TRIGGER IF EXISTS on_order_completed_loyalty ON public.orders;
    CREATE TRIGGER on_order_completed_loyalty
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW
    WHEN (NEW.status IN ('completed', 'partial', 'cancelled', 'failed', 'refunded'))
    EXECUTE FUNCTION public.update_user_loyalty_and_stats();

    DROP TRIGGER IF EXISTS on_order_created_stats ON public.orders;
    CREATE TRIGGER on_order_created_stats
    AFTER INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_loyalty_and_stats();

END $$;
