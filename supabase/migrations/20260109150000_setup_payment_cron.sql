-- Schedule the pending payments check to run every 5 minutes
-- This acts as a fallback for the Heleket webhook
SELECT cron.schedule(
    'check-pending-payments-every-5-minutes',
    '*/5 * * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/check_pending_payments',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);
