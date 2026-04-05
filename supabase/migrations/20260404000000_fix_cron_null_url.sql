-- Fixed Migration: Fix cron job URL null issue
-- Date: 2026-04-04
-- Purpose: Fix the null URL issue in cron job triggers

-- 1. Fix the main sync trigger function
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
        -- Get credentials with proper fallback logic
        v_url := NULL;
        v_key := NULL;
        
        -- Try to get from vault.decrypted_secrets (standard Supabase)
        BEGIN
            SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL';
            SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
        EXCEPTION WHEN OTHERS THEN
            -- Reset to NULL if there's any error in vault access
            v_url := NULL;
            v_key := NULL;
        END;

        -- Fallback to instance-specific values if vault is not accessible
        -- These match the instance slhabalxiecobkzbkiqd
        IF v_url IS NULL THEN
            v_url := 'https://slhabalxiecobkzbkiqd.supabase.co';
        END IF;
        
        IF v_key IS NULL THEN
            v_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA';
        END IF;

        -- Only trigger sync if we have a valid URL
        IF v_url IS NOT NULL AND v_key IS NOT NULL THEN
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
        ELSE
            RAISE LOG 'Failed to trigger sync: URL or key is null';
        END IF;
    END IF;
END;
$$;

-- 2. Fix the backlog sync function as well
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
        -- Get credentials with proper fallback logic
        v_url := NULL;
        v_key := NULL;
        
        -- Get credentials
        BEGIN
            SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'SUPABASE_URL';
            SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
        EXCEPTION WHEN OTHERS THEN
            -- Reset to NULL if there's any error in vault access
            v_url := NULL;
            v_key := NULL;
        END;

        -- Fallback to instance-specific values if vault is not accessible
        -- These match the instance slhabalxiecobkzbkiqd
        IF v_url IS NULL THEN
            v_url := 'https://slhabalxiecobkzbkiqd.supabase.co';
        END IF;
        
        IF v_key IS NULL THEN
            v_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsaGFiYWx4aWVjb2JremJraXFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzAwNDkzMSwiZXhwIjoyMDgyNTgwOTMxfQ.HzfZ0uYvxbw7SxQAH9htLcrUEXbA3pNI-zEi3BpkuAA';
        END IF;

        -- Only trigger sync if we have a valid URL
        IF v_url IS NOT NULL AND v_key IS NOT NULL THEN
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
        ELSE
            RAISE LOG 'Failed to trigger backlog sync: URL or key is null';
        END IF;
    END IF;
END;
$$;