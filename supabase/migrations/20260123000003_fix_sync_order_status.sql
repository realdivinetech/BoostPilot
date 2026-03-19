-- Fix sync_order_status to handle unique transaction references and improve resiliency
-- This resolves the issue where order status could not be changed to 'cancelled'

CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INTEGER,
    p_start_count INTEGER,
    p_refund_amount NUMERIC,     -- Amount in user currency (for history)
    p_refund_reason TEXT,
    p_cost NUMERIC DEFAULT NULL,
    p_is_manual_override BOOLEAN DEFAULT FALSE
)
RETURNS VOID AS $$
DECLARE
    v_old_status public.order_status;
    v_user_id UUID;
    v_service_id INTEGER;
    v_currency TEXT;
    v_charge_usd NUMERIC;
    v_charge_local NUMERIC;
    v_quantity INTEGER;
    v_refund_usd NUMERIC := 0;
    v_refund_local NUMERIC := 0;
    v_ref_suffix TEXT;
BEGIN
    -- Get order details
    SELECT status, user_id, service_id, currency, charge, charge_usd, quantity 
    INTO v_old_status, v_user_id, v_service_id, v_currency, v_charge_local, v_charge_usd, v_quantity
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found', p_order_id;
    END IF;

    -- Update order status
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

    -- Handle refund if status is terminal and failed/partial
    IF (p_new_status IN ('cancelled', 'refunded', 'failed') OR (p_new_status = 'partial' AND p_remains > 0) OR p_refund_amount > 0)
       AND v_old_status NOT IN ('cancelled', 'refunded', 'failed') THEN
        
        -- Calculate refund proportions
        IF p_new_status = 'partial' AND p_remains > 0 AND v_quantity > 0 THEN
            v_refund_usd := (v_charge_usd * p_remains) / v_quantity;
            v_refund_local := (v_charge_local * p_remains) / v_quantity;
        ELSIF p_refund_amount > 0 AND v_charge_local > 0 THEN
            v_refund_local := p_refund_amount;
            v_refund_usd := (v_charge_usd * p_refund_amount) / v_charge_local;
        ELSE
            -- Full refund
            v_refund_usd := v_charge_usd;
            v_refund_local := v_charge_local;
        END IF;

        -- Apply refund to user balance (USD Canonical)
        IF v_refund_usd > 0 THEN
            PERFORM public.increment_balance(v_user_id, v_refund_usd);

            -- Ensure unique reference by appending a timestamp or count if needed
            -- This prevents "duplicate key" errors if an order is cancelled/refunded multiple times
            v_ref_suffix := CASE 
                WHEN p_new_status = 'partial' THEN '-PARTIAL-' || (extract(epoch from NOW())::integer % 100000)::text
                ELSE '-' || (extract(epoch from NOW())::integer % 100000)::text
            END;

            -- Record transaction
            INSERT INTO public.transactions (
                user_id, type, amount, currency, status, reference, metadata
            ) VALUES (
                v_user_id, 'refund', v_refund_local, COALESCE(v_currency, 'USD'), 'success', 'REF-' || p_order_id || v_ref_suffix,
                jsonb_build_object(
                    'order_id', p_order_id, 
                    'reason', p_refund_reason, 
                    'automatic', NOT p_is_manual_override,
                    'refund_usd', v_refund_usd,
                    'remains', p_remains,
                    'original_status', v_old_status
                )
            );
        END IF;
    END IF;

    -- Health update (only if service_id exists)
    IF v_service_id IS NOT NULL AND p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
        PERFORM public.recalculate_service_health(v_service_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
