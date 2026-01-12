-- Migration: GMV Accuracy and Statistics View
-- Date: 2026-01-12
-- Description: Updates sync_order_status to handle partial refunds and adds a GMV stats view.

-- 1. Update sync_order_status to accurately update charge and charge_usd for partial refunds
DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT, NUMERIC);

CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INTEGER,
    p_start_count INTEGER,
    p_refund_amount NUMERIC,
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
    v_charge NUMERIC;
    v_charge_usd NUMERIC;
BEGIN
    SELECT status, user_id, service_id, currency, charge, charge_usd 
    INTO v_old_status, v_user_id, v_service_id, v_currency, v_charge, v_charge_usd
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
        is_manual_override = CASE WHEN p_is_manual_override THEN TRUE ELSE is_manual_override END,
        -- Update charges if refund occurs to keep GMV accurate
        charge = CASE WHEN p_refund_amount > 0 THEN v_charge - p_refund_amount ELSE charge END,
        charge_usd = CASE 
            WHEN p_refund_amount > 0 AND v_charge > 0 
            THEN v_charge_usd * ((v_charge - p_refund_amount) / v_charge)
            ELSE charge_usd 
        END,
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Create GMV Statistics View
DROP VIEW IF EXISTS public.gmv_stats;
CREATE OR REPLACE VIEW public.gmv_stats AS
SELECT 
    COALESCE(SUM(charge_usd), 0) as total_gmv,
    COUNT(*) as total_orders
FROM public.orders
WHERE status NOT IN ('cancelled', 'failed', 'refunded');

COMMENT ON FUNCTION public.sync_order_status IS 'Atomic update for order status, counts, and refunds. Automatically adjusts charge_usd for GMV accuracy.';
COMMENT ON VIEW public.gmv_stats IS 'Real-time GMV statistics based on non-cancelled/failed/refunded orders.';
