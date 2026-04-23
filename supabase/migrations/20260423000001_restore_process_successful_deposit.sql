-- Restore/ensure deposit processing RPC used by webhooks & cron
-- Date: 2026-04-23

CREATE OR REPLACE FUNCTION public.process_successful_deposit(
  p_transaction_id uuid,
  p_user_id uuid,
  p_amount_usd numeric,
  p_metadata jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update transaction (idempotent: only transitions pending -> success once)
  UPDATE public.transactions
  SET
    status = 'success',
    amount = p_amount_usd,
    metadata = p_metadata,
    updated_at = now()
  WHERE id = p_transaction_id
    AND status = 'pending';

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Credit user balance
  UPDATE public.users
  SET
    balance = balance + p_amount_usd,
    updated_at = now()
  WHERE id = p_user_id;

  RETURN true;
END;
$$;

-- Ensure API roles can execute (required for PostgREST schema cache visibility)
GRANT EXECUTE ON FUNCTION public.process_successful_deposit(uuid, uuid, numeric, jsonb) TO anon, authenticated, service_role;

