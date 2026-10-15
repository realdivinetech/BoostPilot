-- Harden public.get_vault_secret so a bad placeholder cannot silently break
-- every cron job.
--
-- The vault on this project held the literal string "null" for SUPABASE_URL,
-- and get_vault_secret returned it as if it were a real value, which produced
-- malformed URLs like "null/functions/v1/fx_refresh" inside cron commands.
--
-- The reader now skips empty and "null" placeholders, so a correct secret wins
-- even if a stale row with the same name still exists.
CREATE OR REPLACE FUNCTION public.get_vault_secret(p_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_value text;
BEGIN
  v_value := NULL;

  BEGIN
    SELECT decrypted_secret INTO v_value
      FROM vault.decrypted_secrets
     WHERE name = p_name
       AND decrypted_secret IS NOT NULL
       AND btrim(decrypted_secret) <> ''
       AND lower(btrim(decrypted_secret)) <> 'null'
     LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    v_value := NULL;
  END;

  IF v_value IS NULL THEN
    BEGIN
      SELECT secret INTO v_value
        FROM vault.secrets
       WHERE name = p_name
         AND secret IS NOT NULL
         AND btrim(secret) <> ''
         AND lower(btrim(secret)) <> 'null'
       LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      v_value := NULL;
    END;
  END IF;

  RETURN v_value;
END;
$$;
