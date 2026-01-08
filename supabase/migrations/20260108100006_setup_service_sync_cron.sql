-- Schedule the service sync to run every 6 hours
-- This ensures prices and service details are kept up to date automatically
SELECT cron.schedule(
    'sync-services-every-6-hours',
    '0 */6 * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_services',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);
