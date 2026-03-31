
-- Migration: Advanced Health with Consecutive Failures and Provider Pairing
-- Date: 2026-03-31

-- 1. Add provider_id to orders table for better health tracking per "service-provider pair"
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS provider_id INTEGER REFERENCES public.providers(id);

-- Backfill provider_id from services
UPDATE public.orders o
SET provider_id = s.provider_id
FROM public.services s
WHERE o.service_id = s.id AND o.provider_id IS NULL;

-- 2. Update recalculate_service_health to track consecutive failures
CREATE OR REPLACE FUNCTION public.recalculate_service_health(p_service_id INTEGER)
RETURNS VOID AS $$
DECLARE
    v_avg_completion_time FLOAT;
    v_success_rate FLOAT;
    v_sample_size INTEGER;
    v_distinct_users INTEGER;
    v_consecutive_failures INTEGER := 0;
    v_old_status TEXT;
    v_new_status TEXT;
    v_metrics JSONB;
    v_provider_id INTEGER;
    v_r RECORD;
BEGIN
    -- Get current status and provider_id
    SELECT health_status, provider_id INTO v_old_status, v_provider_id FROM public.services WHERE id = p_service_id;

    -- Calculate consecutive failures (most recent orders first)
    -- We only count failures that are NOT platform/user faults
    FOR v_r IN (
        SELECT status, metadata
        FROM public.orders
        WHERE service_id = p_service_id
        AND status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed')
        ORDER BY created_at DESC
        LIMIT 10
    ) LOOP
        IF v_r.status = 'failed' THEN
            -- Check if it's a provider fault
            IF COALESCE(v_r.metadata->>'refund_reason', '') NOT ILIKE '%balance%'
               AND COALESCE(v_r.metadata->>'refund_reason', '') NOT ILIKE '%funds%'
               AND COALESCE(v_r.metadata->>'refund_reason', '') NOT ILIKE '%money%'
               AND COALESCE(v_r.metadata->>'refund_reason', '') NOT ILIKE '%configuration%'
            THEN
                v_consecutive_failures := v_consecutive_failures + 1;
            ELSE
                -- Non-provider fault breaks the chain of "bad" consecutive failures
                EXIT;
            END IF;
        ELSIF v_r.status IN ('completed', 'partial') THEN
            -- Success breaks the chain
            EXIT;
        END IF;
    END LOOP;

    -- Sliding window: last 15 minutes
    WITH recent_activity AS (
        SELECT 
            status, 
            user_id,
            EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 as completion_minutes
        FROM public.orders
        WHERE service_id = p_service_id
        AND provider_id = v_provider_id -- Match service-provider pair
        AND status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed')
        AND created_at > (NOW() - INTERVAL '15 minutes')
        -- Filter out non-provider faults
        AND (
            status <> 'failed' 
            OR (
                COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%balance%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%funds%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%money%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%configuration%'
            )
        )
        ORDER BY created_at DESC
        LIMIT 50
    )
    SELECT 
        AVG(completion_minutes) FILTER (WHERE status = 'completed'),
        (COUNT(*) FILTER (WHERE status IN ('completed', 'partial'))::FLOAT / NULLIF(COUNT(*), 0)::FLOAT) * 100,
        COUNT(*),
        COUNT(DISTINCT user_id)
    INTO v_avg_completion_time, v_success_rate, v_sample_size, v_distinct_users
    FROM recent_activity;

    -- Health Logic:
    -- 1. If sample is too small or users < 5, don't drop health drastically UNLESS consecutive failures are high
    -- 2. Decrease if failure ratio > 20% (success < 80%) AND users >= 5
    -- 3. OR Decrease if consecutive failures >= 3 (immediate red flag)

    IF v_consecutive_failures >= 5 THEN
        v_new_status := 'POOR';
    ELSIF v_consecutive_failures >= 3 THEN
        v_new_status := 'FAIR';
    ELSIF v_sample_size < 5 OR v_distinct_users < 5 THEN
        v_new_status := COALESCE(v_old_status, 'NEW');
    ELSIF v_success_rate >= 80 THEN
        v_new_status := 'GOOD';
    ELSIF v_success_rate >= 60 THEN
        v_new_status := 'FAIR';
    ELSE
        v_new_status := 'POOR';
    END IF;

    v_metrics := jsonb_build_object(
        'avg_completion_time', ROUND(COALESCE(v_avg_completion_time, 0)::numeric, 2),
        'success_rate', ROUND(COALESCE(v_success_rate, 0)::numeric, 2),
        'sample_size', v_sample_size,
        'distinct_users', v_distinct_users,
        'consecutive_failures', v_consecutive_failures,
        'window_minutes', 15,
        'last_updated', NOW()
    );

    -- Update Service
    UPDATE public.services
    SET 
        health_status = v_new_status,
        health_metrics = v_metrics
    WHERE id = p_service_id;

    -- Log history if status changed
    IF v_old_status IS DISTINCT FROM v_new_status THEN
        INSERT INTO public.service_health_history (service_id, old_status, new_status, metrics, reason)
        VALUES (p_service_id, v_old_status, v_new_status, v_metrics, 
                CASE WHEN v_consecutive_failures >= 3 THEN 'Consecutive Failures' ELSE 'Health Ratio Change' END);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Update create_order_atomic to set provider_id
CREATE OR REPLACE FUNCTION public.create_order_atomic(
    p_user_id UUID,
    p_service_id INTEGER,
    p_quantity INTEGER,
    p_charge NUMERIC,
    p_charge_usd NUMERIC,
    p_cost NUMERIC,
    p_currency TEXT,
    p_link TEXT,
    p_details JSONB,
    p_promo_code TEXT,
    p_discount_amount NUMERIC,
    p_drip JSONB
) RETURNS UUID AS $$
DECLARE
    v_order_id UUID;
    v_user_balance NUMERIC;
    v_user_currency TEXT;
    v_refill_days INTEGER;
    v_has_refill BOOLEAN;
    v_provider_id INTEGER;
BEGIN
    -- 1. Check and Lock User Balance
    SELECT balance, currency INTO v_user_balance, v_user_currency FROM public.users WHERE id = p_user_id FOR UPDATE;

    IF v_user_balance < p_charge_usd THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
    END IF;

    -- 2. Get Service Info including Provider
    SELECT has_refill, refill_days, provider_id INTO v_has_refill, v_refill_days, v_provider_id
    FROM public.services
    WHERE id = p_service_id;

    -- 3. Deduct Balance (USD)
    UPDATE public.users SET balance = balance - p_charge_usd WHERE id = p_user_id;

    -- 4. Create Order Record
    INSERT INTO public.orders (
        user_id, service_id, provider_id, link, quantity, status, cost, charge, charge_usd, currency,
        promo_code, discount_amount, drip, details, remaining, refill_expiry
    ) VALUES (
        p_user_id, p_service_id, v_provider_id, p_link, p_quantity, 'pending', p_cost, p_charge, p_charge_usd,
        COALESCE(p_currency, v_user_currency, 'USD'), p_promo_code, p_discount_amount, p_drip, p_details,
        p_quantity, CASE WHEN v_has_refill AND v_refill_days > 0 THEN NOW() + (v_refill_days || ' days')::INTERVAL ELSE NULL END
    ) RETURNING id INTO v_order_id;

    -- 5. Create Transaction Record
    INSERT INTO public.transactions (
        user_id, type, amount, currency, reference, status, metadata
    ) VALUES (
        p_user_id, 'order_charge', -p_charge, COALESCE(p_currency, v_user_currency, 'USD'),
        v_order_id::TEXT, 'success',
        jsonb_build_object('order_id', v_order_id, 'service_id', p_service_id, 'quantity', p_quantity, 'charge_usd', p_charge_usd)
    );

    RETURN v_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
