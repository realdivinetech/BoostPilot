-- Check cron jobs
SELECT * FROM cron.job;

-- Check recent job runs
SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;

-- Check if pg_cron is enabled
SELECT * FROM pg_extension WHERE extname = 'pg_cron';

-- Check if there are any stuck orders
SELECT id, status, provider_order_id, last_sync_at, created_at 
FROM orders 
WHERE status IN ('pending', 'processing') 
AND (last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '5 minutes')
ORDER BY created_at DESC 
LIMIT 10;