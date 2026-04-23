-- Grant execute permission on the reconciliation function
-- Date: 2026-04-24

GRANT EXECUTE ON FUNCTION public.reconcile_user_balance(UUID) TO anon, authenticated, service_role;
