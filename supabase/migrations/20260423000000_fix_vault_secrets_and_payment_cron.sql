-- Fix vault.secrets column usage and ensure payment cron works
-- Date: 2026-04-23

-- 1) Helper: safely fetch a secret value from vault
-- Prefer vault.decrypted_secrets (available when Vault is configured),
-- otherwise fallback to vault.secrets.secret.
CREATE OR REPLACE FUNCTION public.get_vault_secret(p_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_value text;
BEGIN
  v_value := NULL;

  BEGIN
    SELECT decrypted_secret INTO v_value
    FROM vault.decrypted_secrets
    WHERE name = p_name
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_value := NULL;
  END;

  IF v_value IS NULL THEN
    BEGIN
      SELECT secret INTO v_value
      FROM vault.secrets
      WHERE name = p_name
      LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      v_value := NULL;
    END;
  END IF;

  RETURN v_value;
END;
$$;

-- 2) Fix order sync cron trigger to use helper (avoids old `value` column)
CREATE OR REPLACE FUNCTION public.trigger_order_sync_v5()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  v_url := public.get_vault_secret('SUPABASE_URL');
  v_key := public.get_vault_secret('SUPABASE_SERVICE_ROLE_KEY');

  IF v_url IS NOT NULL AND v_key IS NOT NULL THEN
    PERFORM net.http_post(
      url := v_url || '/functions/v1/sync_orders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || v_key,
        'x-supabase-cron', 'true'
      ),
      body := '{}'
    );
  END IF;
END;
$$;

-- 3) Recreate the pending payment cron job to call check_pending_payments
DO $$
DECLARE
  v_url text;
  v_key text;
BEGIN
  -- Unschedule if exists (avoid duplicates)
  PERFORM cron.unschedule('check-pending-payments-every-5-minutes');

  v_url := public.get_vault_secret('SUPABASE_URL');
  v_key := public.get_vault_secret('SUPABASE_SERVICE_ROLE_KEY');

  IF v_url IS NOT NULL AND v_key IS NOT NULL THEN
    PERFORM cron.schedule(
      'check-pending-payments-every-5-minutes',
      '*/5 * * * *',
      format($cron$SELECT net.http_post(
        url := '%s/functions/v1/check_pending_payments',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'Authorization','Bearer %s',
          'x-supabase-cron','true'
        ),
        body := '{}'
      );$cron$, v_url, v_key)
    );
  END IF;
END $$;

