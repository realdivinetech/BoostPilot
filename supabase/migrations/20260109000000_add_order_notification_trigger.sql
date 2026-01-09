
-- 1. Create a function to automatically insert notifications on order status change
CREATE OR REPLACE FUNCTION public.on_order_status_change_notify()
RETURNS TRIGGER AS $$
DECLARE
    v_service_name TEXT;
    v_user_currency TEXT;
BEGIN
    -- Only notify if status has changed or it's a new order
    IF (TG_OP = 'INSERT' OR (OLD.status IS DISTINCT FROM NEW.status)) THEN
        -- Check if a notification for this order and status already exists (to prevent duplicates from edge functions)
        IF NOT EXISTS (
            SELECT 1 FROM public.notifications 
            WHERE user_id = NEW.user_id 
            AND type = 'order_status' 
            AND (payload->>'order_id')::uuid = NEW.id 
            AND payload->>'status' = NEW.status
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

-- 2. Create the trigger on the orders table
DROP TRIGGER IF EXISTS trigger_order_status_change_notify ON public.orders;
CREATE TRIGGER trigger_order_status_change_notify
    AFTER INSERT OR UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.on_order_status_change_notify();

-- 3. Update existing notifications to 'sent' if they were manually inserted before this change
-- This is just a cleanup step
UPDATE public.notifications SET status = 'sent' WHERE status = 'queued' AND created_at < NOW() - INTERVAL '5 minutes';
