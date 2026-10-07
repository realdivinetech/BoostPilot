-- ============================================================================
-- 20261007000001_add_get_top_services.sql
--
-- Fixes a missing database function. src/app/admin/reports/page.tsx:37 calls
--   adminSupabase.rpc('get_top_services', { limit_count: 10 })
-- but no migration anywhere in this repository (nor supabase/consolidated/
-- full_schema.sql) defines it, so the call always errored and the page silently
-- fell back to pulling up to 1000 orders and counting them in JS.
--
-- Returns a jsonb array of { "name": ..., "count": ... } — the exact shape the
-- page's fallback already produces, so no application code changes are needed.
-- jsonb (rather than RETURNS TABLE(...)) deliberately avoids naming output
-- columns `name` / `count`, both of which collide with built-in Postgres
-- identifiers.
--
-- SECURITY: SECURITY DEFINER with a pinned search_path (matching the S3
-- hardening pattern) and grants scoped to service_role — the only caller.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_top_services(limit_count integer DEFAULT 10)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object('name', v.service_name, 'count', v.order_count)
      ORDER BY v.order_count DESC
    ),
    '[]'::jsonb
  )
  FROM (
    SELECT s.name AS service_name,
           COUNT(*)::int AS order_count
    FROM public.orders o
    JOIN public.services s ON s.id = o.service_id
    WHERE o.service_id IS NOT NULL
    GROUP BY s.id, s.name
    ORDER BY order_count DESC
    LIMIT limit_count
  ) v;
$$;

COMMENT ON FUNCTION public.get_top_services(integer) IS
  'Top N services by order count. Called by the admin reports page with the service-role client.';

REVOKE ALL ON FUNCTION public.get_top_services(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_top_services(integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_top_services(integer) TO service_role;

-- ----------------------------------------------------------------------------
-- POST-CHECK: must return exactly one row, executable by service_role only.
-- ----------------------------------------------------------------------------
SELECT p.oid::regprocedure::text                            AS signature,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_can_call,
       has_function_privilege('anon',       p.oid, 'EXECUTE')    AS anon_can_call
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'get_top_services';
