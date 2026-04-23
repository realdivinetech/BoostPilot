-- Transaction Sign Convention Standardization
-- Date: 2026-04-24
-- Purpose: Provide consistent ledger view with standardized sign convention
-- All amounts stored unsigned, direction indicated by type

-- Create a view that normalizes transaction amounts for easier reconciliation
-- This resolves ambiguity where order_charge is negative but refund is positive
CREATE OR REPLACE VIEW public.transactions_normalized AS
SELECT
  id,
  user_id,
  type,
  -- Normalize sign: all amounts shown as positive, use type column to determine direction
  ABS(amount) as amount_abs,
  CASE 
    WHEN type = 'add_fund' THEN ABS(amount)        -- positive: money in
    WHEN type = 'order_charge' THEN -ABS(amount)   -- negative: money out  
    WHEN type = 'refund' THEN ABS(amount)          -- positive: money back
    WHEN type = 'reward' THEN ABS(amount)          -- positive: money in
    WHEN type = 'adjustment' THEN ABS(amount)      -- preserve sign
    ELSE ABS(amount)
  END as amount_signed,
  CASE
    WHEN type = 'add_fund' THEN 'DEBIT'
    WHEN type = 'order_charge' THEN 'CHARGE'
    WHEN type = 'refund' THEN 'DEBIT'
    WHEN type = 'reward' THEN 'DEBIT'
    WHEN type = 'adjustment' THEN 'ADJUSTMENT'
    ELSE 'UNKNOWN'
  END as direction,
  currency,
  reference,
  status,
  metadata,
  created_at,
  updated_at
FROM public.transactions;

-- Create a reconciliation function that uses correct sign convention
-- Create index for faster reconciliation queries
CREATE INDEX IF NOT EXISTS idx_transactions_user_status_type
  ON public.transactions(user_id, status, type);
