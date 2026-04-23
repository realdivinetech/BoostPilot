-- Grant execute permission on the concurrent balance protection order creation RPC
-- Date: 2026-04-24

GRANT EXECUTE ON FUNCTION public.create_order_atomic_v2(
    UUID, INTEGER, INTEGER, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, JSONB, TEXT, NUMERIC, JSONB, TIMESTAMPTZ
) TO anon, authenticated, service_role;
