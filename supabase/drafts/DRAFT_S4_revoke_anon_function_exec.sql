-- ============================================================================
-- DRAFT_S4_revoke_anon_function_exec.sql
-- REVIEW ONLY. Never auto-applied. supabase/drafts/ is deliberately outside
-- supabase/migrations/ so `supabase db push` cannot pick it up.
--
-- FILING: Supabase security finding S4 (CRITICAL, re-derived).
--
-- PROBLEM
--   Every Postgres function ships with an implicit `EXECUTE ... TO PUBLIC`
--   grant, so all 45+ functions in `public` are callable by ANYONE holding the
--   anon key. Several migrations make this worse by granting explicitly:
--     - 20260423000000_restore_process_successful_deposit.sql:42
--         GRANT ... process_successful_deposit ... TO anon, authenticated
--     - 20260424000006_atomic_webhook_processing_grant.sql:4
--     - 20260424000007_create_order_atomic_v2_grant.sql:4
--     - 20260424000009_reconcile_user_balance_grant.sql:4
--     - 20260426000001_fix_webhook_idempotency_grants.sql:1
--     - 20260119000000_add_ton_payments.sql:278
--   `public.get_vault_secret(p_name)` reads Supabase Vault, meaning anon can
--   read secrets (including, historically, the service-role key itself).
--   `increment_balance`, `add_funds_with_conversion`, `decrement_balance`,
--   `process_successful_deposit`, `process_crypto_payment`,
--   `create_order_atomic_v2` let anon mint or move money.
--
-- WHY THIS IS SAFE FOR THE APP
--   Every RPC caller in this repo uses the service-role client, verified:
--     - src: admin/route, admin/reports, miniapp/payments/check, miniapp/user/
--       currency, miniapp/user/referrals, features/admin, features/gateways,
--       features/orders  -> all `createAdminClient()` / `adminClient`
--     - bot: change_user_currency, increment_balance, get_referral_leaderboard
--       -> SUPABASE_KEY = service role
--     - all 17 supabase/functions/*/index.ts -> SUPABASE_SERVICE_ROLE_KEY
--   Nothing authenticates to these functions as `anon` or `authenticated`.
--
-- WHAT MUST KEEP EXECUTING AS anon/authenticated
--   Postgres re-checks EXECUTE against the *current* role when evaluating:
--     (a) RLS policy expressions   -> calls run as anon/authenticated
--     (b) table CHECK constraints  -> checked on INSERT/UPDATE
--     (c) trigger functions        -> fired by DML from the current role
--     (d) views / expression indexes / DEFAULTs / generated columns
--   Revoking those breaks every catalog read, so they are derived dynamically
--   below from pg_policies + pg_trigger + 2 levels of callees.
--   Verified statically across all 143 migrations: the policy set is
--   check_is_admin, check_is_owner, is_admin, is_admin_owner, is_owner; the
--   trigger set is on_order_status_change_notify,
--   on_order_status_change_recalculate_health, trigger_sync_orders_notification,
--   update_updated_at_column, update_user_completed_order_count,
--   update_user_loyalty_and_stats; check_is_admin/check_is_owner also appear in
--   CHECK constraints. The dynamic derivation re-runs that logic so the draft
--   stays correct as the schema evolves.
--
-- PREREQUISITE: S1 (rotate the leaked service-role key). This draft does not
-- and cannot undo a key that is already in git history.
-- ============================================================================

DO $$
DECLARE
  v_allow oid[] := ARRAY[]::oid[];
  v_new   oid[];
  r       record;
  d       int;
BEGIN
  ---------------------------------------------------------------- (a) policies
  FOR r IN
    SELECT coalesce(qual, '') || ' ' || coalesce(with_check, '') AS q
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    SELECT coalesce(array_agg(DISTINCT p.oid), ARRAY[]::oid[]) INTO v_new
    FROM regexp_matches(r.q, '([a-z_][a-z0-9_]*)\s*\(', 'gi') AS mm(fn)
    JOIN pg_proc p
      ON lower(p.proname) = lower(mm.fn[1])
    JOIN pg_namespace n
      ON n.oid = p.pronamespace AND n.nspname = 'public';

    v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);
  END LOOP;

  ----------------------------------------------------------------- (c) triggers
  SELECT coalesce(array_agg(DISTINCT t.tgfoid), ARRAY[]::oid[]) INTO v_new
  FROM pg_trigger t
  JOIN pg_proc p    ON p.oid = t.tgfoid
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE NOT t.tgisinternal AND n.nspname = 'public';

  v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);

  ------------------------------------------------- (a/c) two levels of callees
  FOR d IN 1..2 LOOP
    SELECT coalesce(array_agg(DISTINCT p.oid), ARRAY[]::oid[]) INTO v_new
    FROM unnest(v_allow) AS a(oid)
    CROSS JOIN LATERAL regexp_matches(
             pg_get_functiondef(a.oid),
             '([a-z_][a-z0-9_]*)\s*\(', 'gi') AS mm(fn)
    JOIN pg_proc p
      ON lower(p.proname) = lower(mm.fn[1])
    JOIN pg_namespace n
      ON n.oid = p.pronamespace AND n.nspname = 'public';

    v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);
  END LOOP;

  SELECT array_agg(DISTINCT unnest(v_allow)) INTO v_allow;

  ------------------------------------------------------------------- the fix
  REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
  REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
  GRANT  EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

  IF to_regnamespace('private') IS NOT NULL THEN
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM anon, authenticated;
    GRANT  EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO service_role;
  END IF;

  ------------------------------------------------ restore the non-negotiables
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.oid = ANY (v_allow)
  LOOP
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role',
      r.sig);
  END LOOP;

  RAISE NOTICE 'S4: % function(s) re-exposed to anon/authenticated, remainder revoked',
    COALESCE(array_length(v_allow, 1), 0);
END $$;

-- Functions created AFTER this migration would again default to PUBLIC.
-- Scoped to the role that runs this migration (postgres in Supabase migrations).
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- POST-CHECK (informational, harmless to run repeatedly). The first query MUST
-- return only the allowlisted policy/trigger helpers. The second must be empty.
-- ----------------------------------------------------------------------------
SELECT p.oid::regprocedure::text AS still_anon_executable
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND has_function_privilege('anon', p.oid, 'EXECUTE')
ORDER BY 1;

SELECT p.oid::regprocedure::text AS anon_can_mint_or_read_secrets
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
