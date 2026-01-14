CREATE OR REPLACE FUNCTION public.trigger_sync_orders_notification()
RETURNS TRIGGER AS $$
DECLARE
  v_url text;
  v_key text;
BEGIN
    v_url := NULL;
    v_key := NULL;
    BEGIN
        SELECT secret INTO v_url FROM vault.secrets WHERE name = 'SUPABASE_URL';
    EXCEPTION WHEN OTHERS THEN
        v_url := NULL;
    END;
    BEGIN
        SELECT secret INTO v_key FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY';
    EXCEPTION WHEN OTHERS THEN
        v_key := NULL;
    END;

    IF v_url IS NOT NULL AND v_key IS NOT NULL THEN
        BEGIN
            PERFORM net.http_post(
                url := v_url || '/functions/v1/sync_orders',
                headers := jsonb_build_object(
                    'Content-Type', 'application/json',
                    'Authorization', 'Bearer ' || v_key
                ),
                body := jsonb_build_object('notification_id', NEW.id)
            );
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
