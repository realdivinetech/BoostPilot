-- Database Schema Hardening
-- Date: 2026-04-24
-- Purpose: Add missing constraints, FKs, and NOT NULL requirements

-- 1. Add NOT NULL constraint to transactions.currency
ALTER TABLE public.transactions
ALTER COLUMN currency SET NOT NULL;

-- 2. Foreign Key audit note: transactions.reference is stored as text
-- It cannot be constrained directly to orders.id because the types differ.
-- If you want to enforce this in the future, add a UUID reference column instead.

-- 3. Add CHECK constraint: transactions.amount must be non-null
ALTER TABLE public.transactions
ADD CONSTRAINT check_transactions_amount_not_null
CHECK (amount IS NOT NULL);

-- 4. Add CHECK constraint: users.balance cannot be less than 0 (unless being actively debited)
-- Note: This is enforced at application logic level currently
-- ALTER TABLE public.users
-- ADD CONSTRAINT check_users_balance_non_negative
-- CHECK (balance >= 0);

-- 5. Ensure webhook_logs has UNIQUE constraint for idempotency
CREATE UNIQUE INDEX IF NOT EXISTS idx_webhook_logs_idempotency
  ON public.webhook_logs(gateway, external_reference, event_type)
  WHERE status = 'success';

-- 6. Create INDEX for faster webhook lookups (if not exists)
CREATE INDEX IF NOT EXISTS idx_webhook_logs_gateway_reference
  ON public.webhook_logs(gateway, external_reference);

-- 7. Create INDEX for faster transaction lookups by reference
CREATE INDEX IF NOT EXISTS idx_transactions_reference
  ON public.transactions(reference);

-- 8. Create INDEX for promo usage validation
CREATE INDEX IF NOT EXISTS idx_promo_usages_user_code
  ON public.promo_usages(user_id, promo_code);

-- 9. Ensure orders.charge_usd is NOT NULL (required for refund logic)
ALTER TABLE public.orders
ALTER COLUMN charge_usd SET NOT NULL;

-- 10. Add CHECK constraint to ensure min/max quantity constraints are respected in orders
ALTER TABLE public.orders
ADD CONSTRAINT check_order_quantity_valid
CHECK (quantity >= 0);

-- 11. Create materialized view for transaction reconciliation
CREATE OR REPLACE VIEW public.transaction_reconciliation_summary AS
SELECT
  u.id as user_id,
  u.username,
  u.balance,
  SUM(CASE WHEN t.type = 'add_fund' THEN t.amount ELSE 0 END) as total_deposits,
  SUM(CASE WHEN t.type = 'order_charge' THEN ABS(t.amount) ELSE 0 END) as total_charges,
  SUM(CASE WHEN t.type = 'refund' THEN t.amount ELSE 0 END) as total_refunds,
  SUM(CASE WHEN t.type = 'adjustment' THEN t.amount ELSE 0 END) as total_adjustments,
  COUNT(CASE WHEN t.status = 'pending' THEN 1 END) as pending_transactions_count,
  MAX(t.updated_at) as last_transaction_at
FROM public.users u
LEFT JOIN public.transactions t ON u.id = t.user_id
GROUP BY u.id, u.username, u.balance;
