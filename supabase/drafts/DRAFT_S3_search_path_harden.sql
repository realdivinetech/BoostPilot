-- =============================================================================
-- DRAFT_S3 — pin SET search_path on SECURITY DEFINER functions
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
--
-- FINDING
-- -------
-- 99 SECURITY DEFINER function definitions exist across supabase/migrations/.
-- Only 9 of them carry SET search_path. The other 90 inherit the calling role's
-- search_path, so an unqualified object name inside a definer-rights function
-- resolves against whatever schemas the invoker happens to have on their path.
-- That is the classic definer-rights resolution hazard (search_path injection).
--
-- Distinct function names affected (35 after normalizing the `public.` prefix):
--
--   decrement_balance, increment_balance, get_dashboard_stats,
--   get_referral_leaderboard, private.get_config, process_crypto_payment,
--   public.add_funds_with_conversion, public.change_user_currency,
--   public.check_column_precision, public.create_order_atomic,
--   public.create_order_atomic_v2, public.get_sync_diagnostics,
--   public.get_vault_secret, public.is_admin, public.is_admin_owner,
--   public.is_manager, public.is_owner, public.is_support,
--   public.on_order_status_change_notify,
--   public.on_order_status_change_recalculate_health,
--   public.process_successful_deposit, public.recalculate_all_user_stats,
--   public.recalculate_service_health, public.refresh_stale_services_health,
--   public.sync_order_backlog, public.sync_order_status,
--   public.sync_refill_status, public.trigger_order_sync_v3,
--   public.trigger_order_sync_v4, public.trigger_order_sync_v5,
--   public.trigger_order_sync_v6, public.trigger_sync_orders_notification,
--   public.update_user_loyalty_and_stats, update_gateway_fees,
--   update_gateway_status
--
-- APPROACH
-- --------
-- SET search_path = <own schema>, public, pg_temp
--
-- This is deliberately narrow. Postgres always puts pg_catalog first, and the
-- effective owner path today is already effectively `"$user", public` (Supabase does
-- not create per-user schemas), so this preserves existing name resolution while
-- making it explicit and invoker-independent.
--
-- `auth` and `extensions` are intentionally NOT added. Putting `auth` on the path
-- would let auth.users shadow public.users for any function that references `users`
-- unqualified — a behaviour change, not a hardening. If a specific function genuinely
-- needs `extensions`, pin that one by hand after review.

BEGIN;

DO $$
DECLARE
  v_oid oid;
  v_schema text;
  v_def text;
  v_new text;
  v_path text;
  v_hardened int := 0;
  v_skipped int := 0;
BEGIN
  FOR v_oid, v_schema IN
    SELECT p.oid, n.nspname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.prosecdef
      AND p.prokind = 'f'
      AND (
        p.proconfig IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'
        )
      )
    ORDER BY n.nspname, p.proname
  LOOP
    v_def := pg_get_functiondef(v_oid);

    IF v_def ~ 'SET search_path\s*=' THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    IF v_schema = 'public' THEN
      v_path := 'public, pg_temp';
    ELSE
      v_path := format('%I, public, pg_temp', v_schema);
    END IF;

    v_new := regexp_replace(v_def, ';\s*$', format(' SET search_path = %s;', v_path), '');

    IF v_new = v_def THEN
      v_skipped := v_skipped + 1;
      RAISE NOTICE 'S3: could not locate trailing semicolon for oid %', v_oid;
      CONTINUE;
    END IF;

    EXECUTE v_new;
    v_hardened := v_hardened + 1;
  END LOOP;

  RAISE NOTICE 'S3: hardened % SECURITY DEFINER function(s), % skipped', v_hardened, v_skipped;
END;
$$;

COMMIT;

-- =============================================================================
-- VERIFICATION — the first query must return 0
-- =============================================================================
-- SELECT count(*)
--   FROM pg_proc p
--  WHERE p.prosecdef
--    AND p.prokind = 'f'
--    AND (p.proconfig IS NULL
--         OR NOT EXISTS (SELECT 1 FROM unnest(p.proconfig) c WHERE c LIKE 'search_path=%'));
--
-- Review what actually changed:
-- SELECT n.nspname, p.proname, p.proconfig
--   FROM pg_proc p
--   JOIN pg_namespace n ON n.oid = p.pronamespace
--  WHERE p.prosecdef AND p.prokind = 'f'
--  ORDER BY 1, 2;
