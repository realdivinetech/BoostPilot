-- Migration: Enhanced Order Sync for Backlog Processing
-- Date: 2026-04-03
-- Purpose: Ensure orders with null last_sync_at are processed efficiently

-- 1. Create a more efficient index for sync operations
DROP INDEX IF EXISTS idx_orders_status_sync;
CREATE INDEX idx_orders_status_sync_v2 ON public.orders(status, last_sync_at) 
WHERE status IN ('pending', 'processing', 'in_progress', 'refilling') AND is_manual_override = false;

-- 2. Create a function to handle backlog sync more efficiently
CREATE OR REPLACE FUNCTION public.sync_order_backlog()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_url text;
    v_key text;
    v_unsynced_count integer;
BEGIN
    -- Count unsynced orders
    SELECT COUNT(*) INTO v_unsynced_count 
    FROM public.orders 
    WHERE status IN ('pending', 'processing', 'in_progress', 'refilling', 'partial')
    AND last_sync_at IS NULL
    AND is_manual_override = false
    AND provider_order_id IS NOT NULL;
    
    IF v_unsynced_count > 0 THEN
        -- Get credentials
        BEGIN
            SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL';
            SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
        EXCEPTION WHEN OTHERS THEN
            v_url := 'https://slhabalxiecobkzbkiqd.supabase.co';
            v_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaWFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA';
        END;

        -- Trigger sync with higher priority for backlog
        PERFORM net.http_post(
            url := v_url || '/functions/v1/sync_orders',
            headers := jsonb_build_object(
                'Content-Type', 'application/json',
                'Authorization', 'Bearer ' || v_key,
                'x-supabase-cron', 'true',
                'x-sync-priority', 'backlog'
            ),
            body := jsonb_build_object('mode', 'backlog_clear')
        );
        
        RAISE LOG 'Triggered backlog sync for % orders', v_unsynced_count;
    END IF;
END;
$$;

-- 3. Update the main sync trigger to be more aggressive with null last_sync_at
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
    -- Check for stale orders (never synced or not synced in last 5 minutes)
    SELECT COUNT(*) INTO v_stale_count
    FROM public.orders 
    WHERE status IN ('pending', 'processing', 'in_progress', 'refilling', 'partial')
    AND (last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '5 minutes')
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

-- 4. Update cron job to use the new trigger - every 30 seconds
SELECT cron.unschedule('sync-orders-every-minute');

-- Schedule to run every 30 seconds (0th and 30th second of every minute)
SELECT cron.schedule(
    'sync-orders-every-30-seconds',
    '*/30 * * * *',
    $$ SELECT public.trigger_order_sync_v6(); $$
);

-- 5. Also schedule a backlog cleanup every 10 minutes
SELECT cron.schedule(
    'sync-order-backlog',
    '*/10 * * * *',
    $$ SELECT public.sync_order_backlog(); $$
);

-- 6. Update diagnostics
CREATE OR REPLACE FUNCTION public.get_sync_diagnostics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_cron_job record;
    v_backlog_job record;
    v_last_run record;
    v_backlog_last_run record;
    v_unsynced_count integer;
    v_stale_count integer;
BEGIN
    -- Get cron jobs
    SELECT * INTO v_cron_job FROM cron.job WHERE jobname = 'sync-orders-every-minute';
    SELECT * INTO v_backlog_job FROM cron.job WHERE jobname = 'sync-order-backlog';
    
    -- Get last run details
    SELECT * INTO v_last_run FROM cron.job_run_details WHERE jobid = v_cron_job.jobid ORDER BY start_time DESC LIMIT 1;
    SELECT * INTO v_backlog_last_run FROM cron.job_run_details WHERE jobid = v_backlog_job.jobid ORDER BY start_time DESC LIMIT 1;
    
    -- Count problematic orders
    SELECT COUNT(*) INTO v_unsynced_count 
    FROM public.orders 
    WHERE status IN ('pending', 'processing', 'in_progress', 'refilling', 'partial')
    AND last_sync_at IS NULL
    AND is_manual_override = false
    AND provider_order_id IS NOT NULL;
    
    SELECT COUNT(*) INTO v_stale_count
    FROM public.orders 
    WHERE status IN ('pending', 'processing', 'in_progress', 'refilling', 'partial')
    AND (last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '5 minutes')
    AND is_manual_override = false
    AND provider_order_id IS NOT NULL;
    
    RETURN jsonb_build_object(
        'main_job_exists', v_cron_job.jobid IS NOT NULL,
        'main_schedule', v_cron_job.schedule,
        'main_last_run_status', v_last_run.status,
        'main_last_run_time', v_last_run.start_time,
        'main_last_run_error', v_last_run.return_message,
        
        'backlog_job_exists', v_backlog_job.jobid IS NOT NULL,
        'backlog_schedule', v_backlog_job.schedule,
        'backlog_last_run_status', v_backlog_last_run.status,
        'backlog_last_run_time', v_backlog_last_run.start_time,
        'backlog_last_run_error', v_backlog_last_run.return_message,
        
        'unsynced_orders', v_unsynced_count,
        'stale_orders', v_stale_count,
        'pg_net_enabled', (SELECT count(*) > 0 FROM pg_extension WHERE extname = 'pg_net'),
        'pg_cron_enabled', (SELECT count(*) > 0 FROM pg_extension WHERE extname = 'pg_cron'),
        'function_version', 'v6'
    );
END;
$$;