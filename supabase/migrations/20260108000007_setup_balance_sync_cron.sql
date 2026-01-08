-- Schedule the provider balance sync to run every hour
-- This keeps your provider credit information up to date
SELECT cron.schedule(
    'sync-balances-every-hour',
    '0 * * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_balances',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);
