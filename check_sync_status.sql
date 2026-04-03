-- Diagnostic Query: Check Order Sync Status
-- Run this in your Supabase SQL Editor to identify stuck orders

-- 1. Find all orders that are stuck in 'processing' status
SELECT 
  id,
  provider_order_id,
  status,
  remaining,
  quantity,
  start_count,
  last_sync_at,
  services->'providers'->>'name' as provider_name,
  created_at
FROM orders
WHERE status IN ('pending', 'processing', 'in_progress', 'partial', 'refilling')
  AND provider_order_id IS NOT NULL
  AND is_manual_override = false
ORDER BY last_sync_at ASC NULLS FIRST
LIMIT 50;

-- 2. Check if cron job is running
SELECT 
  jobid,
  jobname,
  schedule,
  last_run,
  next_run,
  last_status,
  last_duration
FROM cron.job
WHERE jobname LIKE '%sync%';

-- 3. Check recent sync runs and errors
SELECT 
  jobid,
  jobname,
  start_time,
  end_time,
  status,
  return_message
FROM cron.job_run_details
WHERE jobname LIKE '%sync%'
ORDER BY start_time DESC
LIMIT 20;

-- 4. Check orders that have never been synced
SELECT 
  id,
  provider_order_id,
  status,
  remaining,
  quantity,
  last_sync_at,
  created_at
FROM orders
WHERE last_sync_at IS NULL
  AND provider_order_id IS NOT NULL
  AND status IN ('pending', 'processing', 'in_progress', 'partial')
ORDER BY created_at ASC
LIMIT 20;

-- 5. Manual trigger to sync all stuck orders (run this if needed)
-- This will call the sync_orders function immediately
SELECT public.trigger_order_sync_v5();
