-- Migration: Fix recalculate_service_health to avoid invalid orders.metadata reference
-- Date: 2026-04-01

CREATE OR REPLACE FUNCTION public.recalculate_service_health(p_service_id INTEGER)
RETURNS VOID AS $$
DECLARE
    v_avg_completion_time FLOAT;
    v_success_rate FLOAT;
    v_sample_size INTEGER;
    v_health_status TEXT;
BEGIN
    WITH recent_orders AS (
        SELECT 
            status,
            created_at,
            completed_at,
            EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 AS completion_minutes
        FROM public.orders
        WHERE service_id = p_service_id
        AND status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed')
        ORDER BY created_at DESC
        LIMIT 10
    )
    SELECT 
        AVG(completion_minutes) FILTER (WHERE status = 'completed'),
        (COUNT(*) FILTER (WHERE status IN ('completed', 'partial'))::FLOAT / NULLIF(COUNT(*), 0)::FLOAT) * 100,
        COUNT(*)
    INTO v_avg_completion_time, v_success_rate, v_sample_size
    FROM recent_orders;

    IF v_sample_size < 3 THEN
        v_health_status := 'NEW';
    ELSIF v_success_rate >= 90 THEN
        v_health_status := 'GOOD';
    ELSIF v_success_rate >= 70 THEN
        v_health_status := 'FAIR';
    ELSE
        v_health_status := 'POOR';
    END IF;

    UPDATE public.services
    SET 
        health_status = v_health_status,
        health_metrics = jsonb_build_object(
            'avg_completion_time', ROUND(COALESCE(v_avg_completion_time, 0)::numeric, 2),
            'success_rate', ROUND(COALESCE(v_success_rate, 0)::numeric, 2),
            'sample_size', v_sample_size,
            'last_updated', NOW()
        )
    WHERE id = p_service_id;
END;
$$ LANGUAGE plpgsql;
