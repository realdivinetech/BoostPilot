-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create a vault for the service role key if needed, or just use a direct secret in the edge function
-- For simplicity and standard Supabase practice, we trigger the Edge Function via HTTP

-- Schedule the order sync to run every minute
-- We use net.http_post to call the edge function
SELECT cron.schedule(
    'sync-orders-every-minute',
    '* * * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_orders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);

-- Also schedule a slightly less frequent one for refills specifically if needed, 
-- but since sync_orders handles both, one cron is enough for real-time.
