
-- Migration: Advanced Service Health and Webhook Idempotency
-- Date: 2026-03-31

-- 1. Create Webhook Logs table for Idempotency and Audit
CREATE TABLE IF NOT EXISTS public.webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gateway TEXT NOT NULL,
    external_reference TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    status TEXT NOT NULL, -- 'success', 'error', 'pending'
    error_message TEXT,
    processing_time_ms INTEGER,
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(gateway, external_reference, event_type)
);

-- 2. Create Service Health History table
CREATE TABLE IF NOT EXISTS public.service_health_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id INTEGER REFERENCES public.services(id) ON DELETE CASCADE,
    old_status TEXT,
    new_status TEXT NOT NULL,
    metrics JSONB NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Atomic Deposit Processing RPC
CREATE OR REPLACE FUNCTION public.process_successful_deposit(
    p_transaction_id UUID,
    p_user_id UUID,
    p_amount_usd NUMERIC,
    p_metadata JSONB
) RETURNS BOOLEAN AS $$
BEGIN
    -- Update Transaction
    UPDATE public.transactions
    SET 
        status = 'success',
        amount = p_amount_usd,
        metadata = p_metadata,
        updated_at = NOW()
    WHERE id = p_transaction_id AND status = 'pending';

    IF NOT FOUND THEN
        -- If already success or not pending, return false
        RETURN FALSE;
    END IF;

    -- Update User Balance
    UPDATE public.users
    SET 
        balance = balance + p_amount_usd,
        updated_at = NOW()
    WHERE id = p_user_id;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Advanced Service Health Calculation
CREATE OR REPLACE FUNCTION public.recalculate_service_health(p_service_id INTEGER)
RETURNS VOID AS $$
DECLARE
    v_avg_completion_time FLOAT;
    v_success_rate FLOAT;
    v_sample_size INTEGER;
    v_distinct_users INTEGER;
    v_old_status TEXT;
    v_new_status TEXT;
    v_metrics JSONB;
BEGIN
    -- Get current status for history
    SELECT health_status INTO v_old_status FROM public.services WHERE id = p_service_id;

    -- Sliding window: last 15 minutes OR last 20 orders (whichever is more relevant)
    -- But for this requirement, we focus on a "window" of recent activity
    WITH recent_activity AS (
        SELECT 
            status, 
            user_id,
            EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 as completion_minutes
        FROM public.orders
        WHERE service_id = p_service_id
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
    -- 1. If sample is too small or users < 5, don't drop health drastically
    -- 2. Decrease only if failure ratio > 20% (success < 80%) AND users >= 5
    -- 3. Increase health gradually is handled by the "recent activity" naturally, 
    --    but we can add a specific "recovery" boost.

    IF v_sample_size < 5 OR v_distinct_users < 5 THEN
        -- Keep existing status or set to NEW if never set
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
        INSERT INTO public.service_health_history (service_id, old_status, new_status, metrics)
        VALUES (p_service_id, v_old_status, v_new_status, v_metrics);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
