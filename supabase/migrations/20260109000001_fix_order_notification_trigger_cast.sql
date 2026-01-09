
-- Fix cast error in order notification trigger
-- payload->>'status' returns text, while NEW.status is an enum. 
-- Explicit cast to TEXT is required for comparison.

CREATE OR REPLACE FUNCTION public.on_order_status_change_notify()
RETURNS TRIGGER AS $$
DECLARE
    v_service_name TEXT;
BEGIN
    -- Only notify if status has changed or it's a new order
    IF (TG_OP = 'INSERT' OR (OLD.status IS DISTINCT FROM NEW.status)) THEN
        -- Check if a notification for this order and status already exists
        IF NOT EXISTS (
            SELECT 1 FROM public.notifications 
            WHERE user_id = NEW.user_id 
            AND type = 'order_status' 
            AND (payload->>'order_id')::uuid = NEW.id 
            AND payload->>'status' = NEW.status::TEXT
            AND created_at > NOW() - INTERVAL '1 minute'
        ) THEN
            -- Fetch service name
            SELECT name INTO v_service_name FROM public.services WHERE id = NEW.service_id;
            
            -- Insert into notifications table
            INSERT INTO public.notifications (
                user_id,
                type,
                payload,
                status
            ) VALUES (
                NEW.user_id,
                'order_status',
                jsonb_build_object(
                    'order_id', NEW.id,
                    'status', NEW.status,
                    'service_name', COALESCE(v_service_name, 'Service'),
                    'quantity', NEW.quantity,
                    'charge', NEW.charge,
                    'currency', NEW.currency
                ),
                'queued'
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
