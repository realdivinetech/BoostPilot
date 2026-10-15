-- orders_snapshot_service_name() is a BEFORE INSERT trigger function, so it is
-- only ever invoked by the trigger machinery (EXECUTE privilege is checked when
-- the trigger is created, not when a row is inserted). It must never be
-- callable as an RPC by anon or authenticated clients, which is what the
-- anon_security_definer_function_executable and
-- authenticated_security_definer_function_executable lints report.
REVOKE ALL ON FUNCTION public.orders_snapshot_service_name() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.orders_snapshot_service_name() FROM anon;
REVOKE ALL ON FUNCTION public.orders_snapshot_service_name() FROM authenticated;

-- Post-check: only the owner should retain EXECUTE.
SELECT routine_name, grantee
  FROM information_schema.routine_privileges
 WHERE specific_name = 'orders_snapshot_service_name'
 ORDER BY grantee;