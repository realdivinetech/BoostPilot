-- Revert accidental test deposit credits created during webhook simulation
-- Date: 2026-04-23

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT id, user_id, amount, metadata
    FROM public.transactions
    WHERE id IN (
      '3673c883-3dbe-4aaa-b0ef-abe88608fee3', -- TEST_REF_789
      '271f475a-54b4-4207-a369-038c6dd54cbe'  -- manual RPC test
    )
    AND status = 'success'
  LOOP
    -- Remove credited funds from user balance (bounded at zero for safety)
    UPDATE public.users
    SET
      balance = CASE WHEN balance >= r.amount THEN balance - r.amount ELSE 0 END,
      updated_at = now()
    WHERE id = r.user_id;

    -- Mark transaction failed with explicit reversal metadata for traceability
    UPDATE public.transactions
    SET
      status = 'failed',
      metadata = COALESCE(r.metadata, '{}'::jsonb) || jsonb_build_object(
        'reversed_test_credit', true,
        'reversed_at', now(),
        'reversal_reason', 'Reverted accidental test webhook credit'
      ),
      updated_at = now()
    WHERE id = r.id;
  END LOOP;
END $$;

