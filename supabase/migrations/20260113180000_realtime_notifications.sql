-- Enable pg_net extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "pg_net";

-- Create a function to trigger the sync_orders edge function
CREATE OR REPLACE FUNCTION public.trigger_sync_orders_notification()
RETURNS TRIGGER AS $$
BEGIN
    -- Call the sync_orders edge function immediately
    -- We use net.http_post to call the edge function, similar to the cron job
    PERFORM
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_orders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := jsonb_build_object('notification_id', NEW.id)
      );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger on the notifications table
DROP TRIGGER IF EXISTS trigger_notification_immediate_sync ON public.notifications;
CREATE TRIGGER trigger_notification_immediate_sync
    AFTER INSERT ON public.notifications
    FOR EACH ROW
    WHEN (NEW.status = 'queued')
    EXECUTE FUNCTION public.trigger_sync_orders_notification();
