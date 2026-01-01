
-- Add completed_at to orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- Add health fields to services
ALTER TABLE services ADD COLUMN IF NOT EXISTS health_status TEXT DEFAULT 'Unknown';
ALTER TABLE services ADD COLUMN IF NOT EXISTS health_metrics JSONB DEFAULT '{"avg_completion_time": 0, "success_rate": 0, "sample_size": 0}'::JSONB;

-- Function to recalculate service health
CREATE OR REPLACE FUNCTION recalculate_service_health(p_service_id BIGINT)
RETURNS VOID AS $$
DECLARE
    v_avg_completion_time FLOAT;
    v_success_rate FLOAT;
    v_sample_size INT;
    v_health_status TEXT;
BEGIN
    -- Get last 5 orders that reached a terminal state
    WITH recent_orders AS (
        SELECT 
            status,
            created_at,
            completed_at,
            EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 as completion_minutes
        FROM orders
        WHERE service_id = p_service_id
        AND status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed')
        ORDER BY created_at DESC
        LIMIT 5
    )
    SELECT 
        AVG(completion_minutes) FILTER (WHERE status = 'completed'),
        (COUNT(*) FILTER (WHERE status = 'completed')::FLOAT / COUNT(*)::FLOAT) * 100,
        COUNT(*)
    INTO 
        v_avg_completion_time,
        v_success_rate,
        v_sample_size
    FROM recent_orders;

    -- Determine health status
    IF v_sample_size < 5 THEN
        v_health_status := 'Unknown';
    ELSIF v_success_rate = 100 THEN
        v_health_status := 'Good';
    ELSIF v_success_rate >= 60 THEN
        v_health_status := 'Fair';
    ELSE
        v_health_status := 'Poor';
    END IF;

    -- Update service
    UPDATE services
    SET 
        health_status = v_health_status,
        health_metrics = jsonb_build_object(
            'avg_completion_time', COALESCE(v_avg_completion_time, 0),
            'success_rate', COALESCE(v_success_rate, 0),
            'sample_size', v_sample_size,
            'last_updated', NOW()
        )
    WHERE id = p_service_id;
END;
$$ LANGUAGE plpgsql;
