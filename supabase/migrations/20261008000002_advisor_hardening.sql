-- =============================================================================
-- 20261008000002_advisor_hardening.sql
--
-- Fixes for the Supabase Advisor findings reviewed on 2026-10-08 (see the
-- audit notes in the PR). Every statement below was ground-truthed against
-- the live database first.
--
-- FINDINGS ADDRESSED
--
-- 1. [Critical] "RLS missing" on 5 views -- gmv_stats, gateway_status_view,
--    transactions_normalized, transaction_reconciliation_summary,
--    crypto_payments_summary had no security_invoker, so they executed with
--    owner (postgres) rights and bypassed RLS, and all five carried
--    anon/authenticated grants of arwdDxtm. Any anon key could therefore dump
--    every user's balances, transactions and reconciliation data.
--    Fix: enable security_invoker (PG 15+, this project runs PG 17.6) and
--    strip anon/authenticated from the four service-role-only views.
--    gateway_status_view stays publicly readable (miniapp
--    getAvailableGateways) but is narrowed to SELECT only.
--    Verified safe: that query selects only gateway columns from the left
--    side of the view, anon/authenticated hold SELECT on payment_gateways,
--    gateway_daily_stats and gateway_limits, and the RLS policy "Users can
--    read enabled gateways" (enabled = true) still applies. The admin
--    readers (dashboard, getGatewayStatus) use the service role and are
--    unaffected.
--
-- 2. [Warning] "RLS policy always true" allowing anon DELETE --
--    fx_rates_policy, promos_policy and settings_policy are FOR ALL with
--    USING (true), and the anon table grants are arwdDxtm, so anon could
--    DELETE rows from those three tables. Dropping them is safe: public
--    reads keep their dedicated SELECT policies ("Allow public read for
--    fx_rates", "Allow public read for promos", settings_select) and admin
--    writes keep "Admins can manage ..." plus the *_manage check_is_admin()
--    policies (verified present on all three tables).
--
-- 3. [Warning] Drift table public.sync_debug_logs -- created by no migration
--    in this repository, referenced nowhere in the tree, RLS-enabled with a
--    single "Service role can do everything" policy whose USING and WITH
--    CHECK are both true (anon had arwdDxtm). All 4,966 rows date from one
--    abandoned 90-minute session on 2026-04-01. Drop it.
--
-- 4. [Warning] "Function search path mutable" -- 000014 pinned every
--    SECURITY DEFINER function, leaving six SECURITY INVOKER functions the
--    advisor still flags. Their bodies reference only public.* objects (or
--    are schema-qualified), so pinning is behaviour-neutral, and
--    public, pg_catalog matches the already-pinned
--    recalculate_service_health(bigint) overload.
--
-- 5. [Performance] "Unindexed foreign keys" -- eight leading columns have no
--    index, all confirmed missing live. CREATE INDEX IF NOT EXISTS guards
--    against name collisions; none of these columns is already the leading
--    column of another index (announcement_views has only a
--    (user_id, announcement_id) composite, which cannot serve
--    announcement_id lookups).
--
-- 6. [Performance/IO] cron.job_run_details holds 103 MB of append-only
--    history. Its only readers (get_cron_logs and the sync-cron health
--    checks) fetch the latest run per job, so keeping 30 days is generous.
--    net._http_response, the other table behind the IO alert, is already
--    clean at 104 kB / 0 rows.
--
-- NOT ADDRESSED HERE, WITH REASONS
--
-- * "Extension in public: pg_net" -- unfixable as-is. pg_net is not
--   relocatable and owns the net schema itself, so
--   ALTER EXTENSION pg_net SET SCHEMA net fails with
--   "cannot move extension ... because the extension contains the schema"
--   (tested and rolled back). Every pg_net object already lives in net;
--   extnamespace = public is metadata-only. Dropping and recreating the
--   extension would churn ~20 trigger/cron dependencies for no gain.
-- * "Unused indexes" -- stale data. Statistics reset at the 2026-10-07
--   restart and the list includes orders_pkey and transactions_pkey with
--   zero scans. Re-evaluate after two weeks of traffic; dropping now would
--   remove live indexes.
-- * "RLS enabled no policy" on private.system_config, public.idempotency_keys,
--   public.service_health_history and public.webhook_logs -- intended
--   deny-all except service_role (S5).
-- * "Public/Signed-In can execute SECURITY DEFINER" on the eight policy and
--   trigger functions -- intended S4 allowlist, RLS policies and triggers
--   evaluate with the calling role and need EXECUTE.
-- * "Multiple permissive policies" -- redundant but identical USING (true)
--   SELECT policies; cosmetic, left alone.
-- * Leaked Password Protection -- an Auth dashboard toggle, not SQL.
-- =============================================================================

-- 1) Views: enforce the underlying tables' RLS -------------------------------

ALTER VIEW public.gmv_stats SET (security_invoker = true);
ALTER VIEW public.gateway_status_view SET (security_invoker = true);
ALTER VIEW public.transactions_normalized SET (security_invoker = true);
ALTER VIEW public.transaction_reconciliation_summary SET (security_invoker = true);
ALTER VIEW public.crypto_payments_summary SET (security_invoker = true);

REVOKE ALL ON public.gmv_stats FROM anon, authenticated;
REVOKE ALL ON public.transactions_normalized FROM anon, authenticated;
REVOKE ALL ON public.transaction_reconciliation_summary FROM anon, authenticated;
REVOKE ALL ON public.crypto_payments_summary FROM anon, authenticated;

REVOKE ALL ON public.gateway_status_view FROM anon, authenticated;
GRANT SELECT ON public.gateway_status_view TO anon, authenticated;

-- 2) Always-true FOR ALL policies (closed anon DELETE) -----------------------

DROP POLICY IF EXISTS fx_rates_policy ON public.fx_rates;
DROP POLICY IF EXISTS promos_policy ON public.promos;
DROP POLICY IF EXISTS settings_policy ON public.settings;

-- 3) Drift table -------------------------------------------------------------

DROP TABLE IF EXISTS public.sync_debug_logs;

-- 4) Pin search_path on the remaining mutable functions ----------------------

ALTER FUNCTION public.cleanup_expired_idempotency_keys() SET search_path = public, pg_catalog;
ALTER FUNCTION public.get_active_gateways() SET search_path = public, pg_catalog;
ALTER FUNCTION public.reconcile_user_balance(uuid) SET search_path = public, pg_catalog;
ALTER FUNCTION public.repair_completed_order_counts() SET search_path = public, pg_catalog;
ALTER FUNCTION public.update_user_completed_order_count() SET search_path = public, pg_catalog;
ALTER FUNCTION public.recalculate_service_health(integer) SET search_path = public, pg_catalog;

-- 5) Unindexed foreign keys --------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_provider_logs_order_id ON private.provider_logs (order_id);
CREATE INDEX IF NOT EXISTS idx_provider_logs_provider_id ON private.provider_logs (provider_id);
CREATE INDEX IF NOT EXISTS idx_announcement_views_announcement_id ON public.announcement_views (announcement_id);
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_user_id ON public.idempotency_keys (user_id);
CREATE INDEX IF NOT EXISTS idx_media_library_uploaded_by ON public.media_library (uploaded_by);
CREATE INDEX IF NOT EXISTS idx_order_audit_logs_admin_id ON public.order_audit_logs (admin_id);
CREATE INDEX IF NOT EXISTS idx_orders_provider_id ON public.orders (provider_id);
CREATE INDEX IF NOT EXISTS idx_services_platform_id ON public.services (platform_id);

-- 6) Trim cron history -------------------------------------------------------

DELETE FROM cron.job_run_details WHERE end_time < now() - interval '30 days';
