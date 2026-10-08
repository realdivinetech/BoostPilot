-- =============================================================================
-- 20261008000004_function_acl_restore.sql
--
-- 20261007000009 revoked EXECUTE on the money/gateway RPCs from anon and
-- authenticated and set ALTER DEFAULT PRIVILEGES ... REVOKE EXECUTE FROM
-- PUBLIC, anon, authenticated so functions created later inherit the revoke.
--
-- 20261008000003 dropped and re-created update_gateway_status /
-- update_gateway_fees (new p_admin_id parameter), and the new definitions
-- inherited the schema DEFAULT (EXECUTE to PUBLIC) instead — so anon and
-- authenticated regained EXECUTE. That matters now: the new functions accept
-- a caller-supplied p_admin_id, so without this revoke an unauthenticated
-- caller could pass a known owner auth-uuid and toggle gateways / change fees.
--
-- Explicit REVOKE + GRANT (do not rely on default privileges here), plus a
-- restoration of the default-privilege guard in case it drifted.
-- =============================================================================

REVOKE EXECUTE ON FUNCTION public.update_gateway_status(uuid, gateway_status, text, uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_gateway_fees(uuid, numeric, integer, text, uuid)
    FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.update_gateway_status(uuid, gateway_status, text, uuid)
    TO service_role;
GRANT EXECUTE ON FUNCTION public.update_gateway_fees(uuid, numeric, integer, text, uuid)
    TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- POST-CHECK 1 — anon/authenticated must have NO execute on the gateway RPCs;
-- service_role must have both. (expect t, t / f, f / t, t)
-- ---------------------------------------------------------------------------
SELECT 'anon' AS role,
       has_function_privilege('anon', 'public.update_gateway_status(uuid,gateway_status,text,uuid)', 'EXECUTE') AS status_exec,
       has_function_privilege('anon', 'public.update_gateway_fees(uuid,numeric,integer,text,uuid)', 'EXECUTE') AS fees_exec
UNION ALL
SELECT 'authenticated',
       has_function_privilege('authenticated', 'public.update_gateway_status(uuid,gateway_status,text,uuid)', 'EXECUTE'),
       has_function_privilege('authenticated', 'public.update_gateway_fees(uuid,numeric,integer,text,uuid)', 'EXECUTE')
UNION ALL
SELECT 'service_role',
       has_function_privilege('service_role', 'public.update_gateway_status(uuid,gateway_status,text,uuid)', 'EXECUTE'),
       has_function_privilege('service_role', 'public.update_gateway_fees(uuid,numeric,integer,text,uuid)', 'EXECUTE');

-- ---------------------------------------------------------------------------
-- POST-CHECK 2 — anon still cannot execute any balance/order-minting function
-- (must return 0 rows).
-- ---------------------------------------------------------------------------
SELECT p.oid::regprocedure::text AS anon_can_mint
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('increment_balance', 'add_funds_with_conversion',
                    'decrement_balance', 'process_successful_deposit',
                    'process_crypto_payment', 'create_order_atomic',
                    'create_order_atomic_v2', 'reconcile_user_balance',
                    'get_vault_secret', 'change_user_currency',
                    'sync_order_status', 'update_gateway_fees',
                    'update_gateway_status')
  AND has_function_privilege('anon', p.oid, 'EXECUTE')
ORDER BY 1;
