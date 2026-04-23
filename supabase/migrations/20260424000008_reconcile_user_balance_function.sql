-- Reconciliation function for normalized transaction sign convention
-- Date: 2026-04-24

CREATE OR REPLACE FUNCTION public.reconcile_user_balance(p_user_id UUID)
RETURNS TABLE(
  user_id UUID,
  expected_balance NUMERIC,
  actual_balance NUMERIC,
  difference NUMERIC,
  is_reconciled BOOLEAN,
  pending_transaction_count BIGINT
) AS $$
DECLARE
  v_calculated_balance NUMERIC := 0;
  v_actual_balance NUMERIC;
BEGIN
  -- Calculate expected balance from transaction history (success only)
  SELECT COALESCE(SUM(
    CASE 
      WHEN t.type = 'add_fund' THEN ABS(t.amount)
      WHEN t.type = 'order_charge' THEN -ABS(t.amount)
      WHEN t.type = 'refund' THEN ABS(t.amount)
      WHEN t.type = 'reward' THEN ABS(t.amount)
      WHEN t.type = 'adjustment' THEN t.amount
      ELSE 0
    END
  ), 0)
  INTO v_calculated_balance
  FROM public.transactions t
  WHERE t.user_id = p_user_id
  AND t.status = 'success';

  -- Get actual balance
  SELECT balance INTO v_actual_balance
  FROM public.users
  WHERE id = p_user_id;

  -- Count pending transactions
  RETURN QUERY
  SELECT
    p_user_id,
    v_calculated_balance,
    v_actual_balance,
    (v_actual_balance - v_calculated_balance),
    (v_actual_balance - v_calculated_balance) = 0,
    COUNT(CASE WHEN t.status = 'pending' THEN 1 END)
  FROM public.transactions t
  WHERE t.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql;
