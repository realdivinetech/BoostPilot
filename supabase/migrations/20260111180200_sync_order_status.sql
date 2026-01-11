-- DB Catch-up Part 2b: sync_order_status
DO $$
BEGIN
    DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT);
    DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT, NUMERIC);

    EXECUTE $func$
    CREATE OR REPLACE FUNCTION public.sync_order_status(
        p_order_id UUID,
        p_new_status public.order_status,
        p_remains INTEGER,
        p_start_count INTEGER,
        p_refund_amount NUMERIC,
        p_refund_reason TEXT,
        p_cost NUMERIC DEFAULT NULL
    )
    RETURNS VOID AS $body$
    DECLARE
        v_old_status public.order_status;
        v_user_id UUID;
        v_service_id INTEGER;
        v_currency TEXT;
    BEGIN
        SELECT status, user_id, service_id, currency INTO v_old_status, v_user_id, v_service_id, v_currency
        FROM public.orders
        WHERE id = p_order_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Order % not found', p_order_id;
        END IF;

        UPDATE public.orders
        SET 
            status = p_new_status,
            remaining = p_remains,
            start_count = p_start_count,
            cost = COALESCE(p_cost, cost),
            delivered = CASE WHEN p_remains IS NOT NULL THEN quantity - p_remains ELSE delivered END,
            completed_at = CASE WHEN p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN NOW() ELSE completed_at END,
            updated_at = NOW(),
            last_sync_at = NOW()
        WHERE id = p_order_id;

        IF p_refund_amount > 0 THEN
            UPDATE public.users
            SET balance = balance + p_refund_amount
            WHERE id = v_user_id;

            INSERT INTO public.transactions (
                user_id, type, amount, currency, status, reference, metadata
            ) VALUES (
                v_user_id, 'refund', p_refund_amount, COALESCE(v_currency, 'USD'), 'success', 'REF-' || p_order_id,
                jsonb_build_object('order_id', p_order_id, 'reason', p_refund_reason, 'automatic', true)
            );
        END IF;

        IF p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
            PERFORM public.recalculate_service_health(v_service_id);
        END IF;
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;
    $func$;
END $$;
