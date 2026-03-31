
-- Update recalculate_service_health to be smarter about failures
CREATE OR REPLACE FUNCTION public.recalculate_service_health(p_service_id INTEGER)
RETURNS VOID AS $$
DECLARE
    v_avg_completion_time FLOAT;
    v_success_rate FLOAT;
    v_sample_size INTEGER;
    v_health_status TEXT;
BEGIN
    -- Only count terminal orders (completed, partial, cancelled, failed, refunded)
    -- We EXCLUDE failures caused by provider balance issues or system configuration errors
    -- because those are not representative of the "service" health itself, but the "account" health.
    WITH recent_orders AS (
        SELECT 
            status, created_at, completed_at,
            EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 as completion_minutes
        FROM public.orders
        WHERE service_id = p_service_id
        AND status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed')
        -- Filter out system-level errors that shouldn't penalize service health
        AND (
            status <> 'failed' 
            OR (
                -- Check refund_reason/metadata for provider balance or config errors
                COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%balance%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%funds%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%money%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%configuration%'
                AND COALESCE(metadata->>'refund_reason', '') NOT ILIKE '%api key%'
            )
        )
        ORDER BY created_at DESC
        LIMIT 10 -- Larger sample for more stability
    )
    SELECT 
        AVG(completion_minutes) FILTER (WHERE status = 'completed'),
        (COUNT(*) FILTER (WHERE status IN ('completed', 'partial'))::FLOAT / NULLIF(COUNT(*), 0)::FLOAT) * 100,
        COUNT(*)
    INTO v_avg_completion_time, v_success_rate, v_sample_size
    FROM recent_orders;

    -- Smarter health determination
    IF v_sample_size < 3 THEN 
        v_health_status := 'NEW'; -- Less than 3 orders = New/Testing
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

-- Add Health Decay Logic
CREATE OR REPLACE FUNCTION public.refresh_stale_services_health()
RETURNS VOID AS $$
BEGIN
    -- Reset statuses older than 12 hours to enticing labels
    -- Unknown -> NEW
    -- POOR -> READY (Meaning ready for a fresh test)
    -- FAIR -> GOOD
    UPDATE public.services
    SET 
        health_status = CASE 
            WHEN health_status = 'POOR' THEN 'READY'
            WHEN health_status = 'FAIR' THEN 'GOOD'
            WHEN health_status = 'Unknown' THEN 'NEW'
            ELSE health_status
        END,
        health_metrics = jsonb_set(
            health_metrics, 
            '{last_updated}', 
            to_jsonb(NOW())
        )
    WHERE 
        (health_metrics->>'last_updated' IS NULL OR 
         (NOW() - (health_metrics->>'last_updated')::TIMESTAMPTZ) > INTERVAL '12 hours')
        AND health_status IN ('POOR', 'FAIR', 'Unknown');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Schedule health refresh every hour
-- Use DO block to unschedule only if exists to avoid error
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-service-health') THEN
        PERFORM cron.unschedule('refresh-service-health');
    END IF;
END $$;

SELECT cron.schedule('refresh-service-health', '0 * * * *', 'SELECT public.refresh_stale_services_health()');
