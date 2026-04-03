-- Manual Fix for Stuck Orders
-- Run this ONLY if you want to force-update orders that are stuck
-- WARNING: This will update all orders that have been stuck for more than 1 hour

-- First, let's see which orders would be affected
SELECT 
  id,
  provider_order_id,
  status,
  remaining,
  quantity,
  last_sync_at,
  EXTRACT(EPOCH FROM (NOW() - last_sync_at))/3600 as hours_since_sync
FROM orders
WHERE status IN ('pending', 'processing', 'in_progress', 'partial')
  AND provider_order_id IS NOT NULL
  AND is_manual_override = false
  AND (last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '1 hour')
ORDER BY last_sync_at ASC NULLS FIRST;

-- If you want to force a sync for these orders, run this:
-- This will update last_sync_at to trigger the next sync cycle
UPDATE orders
SET last_sync_at = NOW() - INTERVAL '2 hours'
WHERE status IN ('pending', 'processing', 'in_progress', 'partial')
  AND provider_order_id IS NOT NULL
  AND is_manual_override = false
  AND (last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '1 hour');

-- Then trigger the sync function
SELECT public.trigger_order_sync_v5();

-- Verify the sync worked
SELECT 
  id,
  provider_order_id,
  status,
  remaining,
  last_sync_at
FROM orders
WHERE provider_order_id IN (
  SELECT provider_order_id 
  FROM orders 
  WHERE last_sync_at < NOW() - INTERVAL '2 hours'
)
ORDER BY last_sync_at DESC
LIMIT 20;
