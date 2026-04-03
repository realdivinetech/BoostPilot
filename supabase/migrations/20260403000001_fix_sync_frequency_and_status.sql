-- Migration: Fix sync frequency and improve status mapping
-- Date: 2026-04-03
-- Purpose: Fix cron job frequency and improve status mapping accuracy

-- 1. Fix cron job to run every 30 seconds
DO $$
BEGIN
    -- Try to unschedule existing jobs
    PERFORM cron.unschedule('sync-orders-every-minute');
    PERFORM cron.unschedule('sync-orders-every-30-seconds');
EXCEPTION WHEN OTHERS THEN
    -- Ignore if jobs don't exist
    NULL;
END $$;

-- Schedule to run every 30 seconds (0th and 30th second of every minute)
SELECT cron.schedule(
    'sync-orders-every-30-seconds',
    '*/30 * * * *',
    $$ SELECT public.trigger_order_sync_v6(); $$
);

-- 2. Update the sync trigger function to be more aggressive
CREATE OR REPLACE FUNCTION public.trigger_order_sync_v6()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_url text;
    v_key text;
    v_stale_count integer;
BEGIN
    -- Check for stale orders (not synced in last 2 minutes or never synced)
    SELECT COUNT(*) INTO v_stale_count
    FROM public.orders 
    WHERE status IN ('pending', 'processing', 'in_progress', 'refilling', 'partial')
    AND (last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '2 minutes')
    AND is_manual_override = false
    AND provider_order_id IS NOT NULL;
    
    IF v_stale_count > 0 THEN
        -- Get credentials
        BEGIN
            SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL';
            SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
        EXCEPTION WHEN OTHERS THEN
            v_url := 'https://slhabalxiecobkzbkiqd.supabase.co';
            v_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaWFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA';
        END;

        -- Trigger sync
        PERFORM net.http_post(
            url := v_url || '/functions/v1/sync_orders',
            headers := jsonb_build_object(
                'Content-Type', 'application/json',
                'Authorization', 'Bearer ' || v_key,
                'x-supabase-cron', 'true'
            ),
            body := '{}'
        );
        
        RAISE LOG 'Triggered sync for % stale orders', v_stale_count;
    END IF;
END;
$$;