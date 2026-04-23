-- Atomic Webhook Processing RPC
-- Date: 2026-04-24
-- Purpose: Prevent double-credits by processing deposit in single atomic transaction
-- with idempotency guarantee

CREATE OR REPLACE FUNCTION public.process_webhook_deposit_atomic(
  p_transaction_id UUID,
  p_user_id UUID,
  p_gateway TEXT,
  p_external_reference TEXT,
  p_event_type TEXT,
  p_amount_usd NUMERIC,
  p_metadata JSONB
)
RETURNS TABLE(
  success BOOLEAN,
  transaction_id UUID,
  already_processed BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_already_processed BOOLEAN := FALSE;
  v_transaction_status TEXT;
  v_webhook_log_id UUID;
BEGIN
  -- 1. CHECK FOR IDEMPOTENCY: Lock webhook_logs row if exists
  -- This prevents concurrent processing of same event
  SELECT id INTO v_webhook_log_id
  FROM public.webhook_logs
  WHERE gateway = p_gateway
    AND external_reference = p_external_reference
    AND event_type = p_event_type
  FOR UPDATE
  LIMIT 1;

  IF v_webhook_log_id IS NOT NULL THEN
    -- Already processed this exact event - return early
    v_already_processed := TRUE;
    RETURN QUERY SELECT true, p_transaction_id::UUID, v_already_processed, 'Webhook already processed';
    RETURN;
  END IF;

  -- 2. LOCK TRANSACTION ROW: Prevent concurrent modifications
  SELECT status INTO v_transaction_status
  FROM public.transactions
  WHERE id = p_transaction_id
  FOR UPDATE;

  IF v_transaction_status IS NULL THEN
    RETURN QUERY SELECT false, p_transaction_id::UUID, false, 'Transaction not found';
    RETURN;
  END IF;

  -- (Optional) Check if already processed
  IF v_transaction_status != 'pending' THEN
    v_already_processed := TRUE;
    RETURN QUERY SELECT true, p_transaction_id::UUID, v_already_processed, 'Transaction already processed as ' || v_transaction_status;
    RETURN;
  END IF;

  -- 3. ATOMIC UPDATE: Process deposit in single transaction
  -- Update transaction status
  UPDATE public.transactions
  SET
    status = 'success',
    amount = p_amount_usd,
    metadata = p_metadata,
    updated_at = NOW()
  WHERE id = p_transaction_id;

  -- Credit user balance
  UPDATE public.users
  SET
    balance = balance + p_amount_usd,
    updated_at = NOW()
  WHERE id = p_user_id;

  -- 4. LOG WEBHOOK: Prevent reprocessing
  INSERT INTO public.webhook_logs (
    gateway, external_reference, event_type, status, payload, processed_at
  ) VALUES (
    p_gateway, p_external_reference, p_event_type, 'success', p_metadata, NOW()
  );

  -- 5. Return success
  RETURN QUERY SELECT true, p_transaction_id::UUID, false, 'Deposit processed successfully';
END;
$$;
