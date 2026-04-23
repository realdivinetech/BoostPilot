-- Grant execute permission on the atomic webhook processing RPC
-- Date: 2026-04-24

GRANT EXECUTE ON FUNCTION public.process_webhook_deposit_atomic(
  UUID,
  UUID,
  TEXT,
  TEXT,
  TEXT,
  NUMERIC,
  JSONB
) TO anon, authenticated, service_role;
