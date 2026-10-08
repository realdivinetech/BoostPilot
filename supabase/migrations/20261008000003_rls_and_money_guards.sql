-- =============================================================================
-- 20261008000003_rls_and_money_guards.sql
--
-- Authorization + money-integrity hardening found in the admin-flow audit.
-- All application code (server actions, API routes, edge functions, bot) uses
-- the service-role client, which BYPASSES RLS, so every change below only
-- narrows what a directly-authenticated PostgREST client could do; no app
-- flow is affected.
--
-- 1. check_is_elevated_admin(): new helper — admin_roles membership limited to
--    owner/admin, matching src/lib/auth-shared.ts (canEditUsers,
--    canManageServices, canEditProviders, gateway-management are all
--    owner|admin). check_is_admin() is left in place for read-only policies.
--
-- 2. gateway_audit_log.admin_id FK repointed from public.users(id) to
--    auth.users(id): no admin has a public.users row (public.users holds
--    Telegram customers), so every audit insert was failing on the FK —
--    matches the working order_audit_logs pattern. Table is empty (0 rows),
--    so the repoint is a no-op on data. The old ON DELETE SET NULL was
--    unexecutable against a NOT NULL column; dropped in favour of NO ACTION.
--
-- 3. update_gateway_status / update_gateway_fees: gained p_admin_id.
--    Under a service-role call auth.uid() is NULL, so check_is_admin() was
--    always false and both RPCs always returned {success:false,'Unauthorized'}
--    (and the server action used to ignore the flag — fixed in TS). The
--    action now passes the acting admin's auth id, and the RPC verifies it
--    maps to an owner/admin row before touching anything. EXECUTE remains
--    revoked from anon/authenticated (20261007000009), so the function-level
--    check is the second gate after PostgREST privileges.
--
-- 4. sync_order_status money clamps:
--    a) p_remains clamped to [0, quantity] — a caller-supplied remains above
--       the ordered quantity produced a partial refund larger than the
--       charge itself (refund = charge * remains / quantity).
--    b) every refund capped at the order's actual charge (both local and USD).
--    c) refund idempotency — resubmitOrder resets status to 'pending', which
--       re-arms the old-status guard; this adds a per-order lifetime guard:
--       if a REF-<order_id>-% refund transaction already exists, no second
--       credit is issued. (The 20261008000001 exemption list stops repeats
--       while the status stays in the terminal set; this stops the
--       resubmit-then-refund path.)
--
-- 5. RLS tightening. Previously, ANY authenticated user could:
--    - UPDATE their own users row (balance, is_blocked, referred_by, ...)
--      via "users_policy"
--    - INSERT/UPDATE/DELETE any active service via "services_policy"
--    - INSERT/UPDATE their own orders and transactions rows
--      (self-ledger writes: fake deposits/refunds/balance movements)
--    and ANY admin_roles member — including viewer/analyst — could read
--    providers.api_key and ALL-write users/orders/transactions/services/
--    settings/fx_rates/payment_gateways/promos/referrals/gateway_limits.
--    Replaced with single elevated (owner|admin) policies; self-SELECT and
--    public-catalog SELECT policies are kept untouched.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Elevated-admin helper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_is_elevated_admin()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE LOWER(email) = LOWER(auth.jwt() ->> 'email')
        AND role::text IN ('owner', 'admin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog;

-- ---------------------------------------------------------------------------
-- 2. gateway_audit_log.admin_id -> auth.users(id)
-- ---------------------------------------------------------------------------
ALTER TABLE public.gateway_audit_log
    DROP CONSTRAINT IF EXISTS gateway_audit_log_admin_id_fkey;
ALTER TABLE public.gateway_audit_log
    ADD CONSTRAINT gateway_audit_log_admin_id_fkey
    FOREIGN KEY (admin_id) REFERENCES auth.users(id);

-- ---------------------------------------------------------------------------
-- 3. Gateway RPCs with acting-admin identity
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.update_gateway_status(uuid, gateway_status, text);
DROP FUNCTION IF EXISTS public.update_gateway_fees(uuid, numeric, integer, text);

CREATE FUNCTION public.update_gateway_status(
    p_gateway_id uuid,
    p_new_status gateway_status,
    p_reason text DEFAULT NULL,
    p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE(success boolean, message text) AS $$
DECLARE
    v_admin_id uuid;
    v_old_status gateway_status;
BEGIN
    -- Service-role callers (the only EXECUTE holders) carry no JWT identity:
    -- require the acting admin's auth id and verify it maps to an
    -- owner/admin row. Authenticated callers (if EXECUTE is ever re-granted)
    -- must pass the elevated check with their own JWT.
    v_admin_id := auth.uid();
    IF v_admin_id IS NULL THEN
        IF p_admin_id IS NULL OR NOT EXISTS (
            SELECT 1
            FROM auth.users au
            JOIN public.admin_roles ar ON LOWER(ar.email) = LOWER(au.email)
            WHERE au.id = p_admin_id
              AND ar.role::text IN ('owner', 'admin')
        ) THEN
            RETURN QUERY SELECT false, 'Unauthorized'::text;
            RETURN;
        END IF;
        v_admin_id := p_admin_id;
    ELSIF NOT public.check_is_elevated_admin() THEN
        RETURN QUERY SELECT false, 'Unauthorized'::text;
        RETURN;
    END IF;

    SELECT status INTO v_old_status FROM payment_gateways WHERE id = p_gateway_id;
    IF NOT FOUND THEN
        RETURN QUERY SELECT false, 'Gateway not found'::text;
        RETURN;
    END IF;

    UPDATE payment_gateways
    SET status = p_new_status, updated_at = NOW()
    WHERE id = p_gateway_id;

    INSERT INTO gateway_audit_log (admin_id, gateway_id, action, previous_values, new_values, reason)
    VALUES (v_admin_id, p_gateway_id, 'enable',
            jsonb_build_object('status', v_old_status),
            jsonb_build_object('status', p_new_status), p_reason);

    RETURN QUERY SELECT true, 'Gateway status updated'::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog;

CREATE FUNCTION public.update_gateway_fees(
    p_gateway_id uuid,
    p_fee_percentage numeric,
    p_fixed_fee_cents integer DEFAULT NULL,
    p_reason text DEFAULT NULL,
    p_admin_id uuid DEFAULT NULL
)
RETURNS TABLE(success boolean, message text) AS $$
DECLARE
    v_admin_id uuid;
BEGIN
    v_admin_id := auth.uid();
    IF v_admin_id IS NULL THEN
        IF p_admin_id IS NULL OR NOT EXISTS (
            SELECT 1
            FROM auth.users au
            JOIN public.admin_roles ar ON LOWER(ar.email) = LOWER(au.email)
            WHERE au.id = p_admin_id
              AND ar.role::text IN ('owner', 'admin')
        ) THEN
            RETURN QUERY SELECT false, 'Unauthorized'::text;
            RETURN;
        END IF;
        v_admin_id := p_admin_id;
    ELSIF NOT public.check_is_elevated_admin() THEN
        RETURN QUERY SELECT false, 'Unauthorized'::text;
        RETURN;
    END IF;

    IF p_fee_percentage < 0 OR p_fee_percentage > 100 THEN
        RETURN QUERY SELECT false, 'Fee percentage must be between 0 and 100'::text;
        RETURN;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM payment_gateways WHERE id = p_gateway_id) THEN
        RETURN QUERY SELECT false, 'Gateway not found'::text;
        RETURN;
    END IF;

    INSERT INTO gateway_audit_log (admin_id, gateway_id, action, previous_values, new_values, reason)
    SELECT v_admin_id, p_gateway_id, 'fee_change',
        jsonb_build_object('fee_percentage', fee_percentage, 'fixed_fee_cents', fixed_fee_cents),
        jsonb_build_object('fee_percentage', p_fee_percentage, 'fixed_fee_cents', COALESCE(p_fixed_fee_cents, fixed_fee_cents)),
        p_reason
    FROM payment_gateways WHERE id = p_gateway_id;

    UPDATE payment_gateways
    SET
        fee_percentage = p_fee_percentage,
        fixed_fee_cents = COALESCE(p_fixed_fee_cents, fixed_fee_cents),
        updated_at = NOW()
    WHERE id = p_gateway_id;

    RETURN QUERY SELECT true, 'Gateway fees updated'::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog;

-- ---------------------------------------------------------------------------
-- 4. sync_order_status: remains clamp, refund cap, refund idempotency
--    (kept identical to 20261008000001 outside the marked changes; keeps the
--    S3 search_path pin from 20261007000014)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INTEGER,
    p_start_count INTEGER,
    p_refund_amount NUMERIC,
    p_refund_reason TEXT,
    p_cost NUMERIC DEFAULT NULL,
    p_is_manual_override BOOLEAN DEFAULT FALSE
)
RETURNS VOID AS $$
DECLARE
    v_old_status public.order_status;
    v_user_id UUID;
    v_service_id INTEGER;
    v_currency TEXT;
    v_charge_usd NUMERIC;
    v_charge_local NUMERIC;
    v_quantity INTEGER;
    v_refund_usd NUMERIC := 0;
    v_refund_local NUMERIC := 0;
    v_ref_suffix TEXT;
BEGIN
    SELECT status, user_id, service_id, currency, charge, charge_usd, quantity
    INTO v_old_status, v_user_id, v_service_id, v_currency, v_charge_local, v_charge_usd, v_quantity
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found', p_order_id;
    END IF;

    -- [4a] Clamp remaining to [0, quantity]. delivered is derived from it, so
    -- an out-of-range caller value previously corrupted both delivered and
    -- the proportional refund below.
    IF p_remains IS NOT NULL THEN
        p_remains := LEAST(GREATEST(p_remains, 0), GREATEST(COALESCE(v_quantity, 0), 0));
    END IF;

    UPDATE public.orders
    SET
        status = p_new_status,
        remaining = p_remains,
        start_count = p_start_count,
        cost = COALESCE(p_cost, cost),
        delivered = CASE WHEN p_remains IS NOT NULL THEN quantity - p_remains ELSE delivered END,
        completed_at = CASE WHEN p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN NOW() ELSE completed_at END,
        updated_at = NOW(),
        last_sync_at = NOW()
    WHERE id = p_order_id;

    IF (p_new_status IN ('cancelled', 'refunded', 'failed') OR (p_new_status = 'partial' AND p_remains > 0) OR p_refund_amount > 0)
       AND v_old_status NOT IN ('partial', 'cancelled', 'refunded', 'failed') THEN

        IF p_new_status = 'partial' AND p_remains > 0 AND v_quantity > 0 THEN
            v_refund_usd := (v_charge_usd * p_remains) / v_quantity;
            v_refund_local := (v_charge_local * p_remains) / v_quantity;
        ELSIF p_refund_amount > 0 AND v_charge_local > 0 THEN
            v_refund_local := p_refund_amount;
            v_refund_usd := (v_charge_usd * p_refund_amount) / v_charge_local;
        ELSE
            v_refund_usd := v_charge_usd;
            v_refund_local := v_charge_local;
        END IF;

        -- [4b] Never refund more than the order was charged.
        v_refund_usd := LEAST(GREATEST(v_refund_usd, 0), GREATEST(COALESCE(v_charge_usd, 0), 0));
        v_refund_local := LEAST(GREATEST(v_refund_local, 0), GREATEST(COALESCE(v_charge_local, 0), 0));

        -- [4c] One refund per order, ever: resubmitting a refunded order
        -- resets status to 'pending', re-arming the old-status guard above.
        IF v_refund_usd > 0 AND NOT EXISTS (
            SELECT 1 FROM public.transactions t
            WHERE t.user_id = v_user_id
              AND t.type = 'refund'
              AND t.reference LIKE 'REF-' || p_order_id::text || '-%'
        ) THEN
            PERFORM public.increment_balance(v_user_id, v_refund_usd);

            v_ref_suffix := CASE
                WHEN p_new_status = 'partial' THEN '-PARTIAL-' || (extract(epoch from NOW())::integer % 100000)::text
                ELSE '-' || (extract(epoch from NOW())::integer % 100000)::text
            END;

            INSERT INTO public.transactions (
                user_id, type, amount, currency, status, reference, metadata
            ) VALUES (
                v_user_id, 'refund', v_refund_local, COALESCE(v_currency, 'USD'), 'success', 'REF-' || p_order_id || v_ref_suffix,
                jsonb_build_object(
                    'order_id', p_order_id,
                    'reason', p_refund_reason,
                    'automatic', NOT p_is_manual_override,
                    'refund_usd', v_refund_usd,
                    'remains', p_remains,
                    'original_status', v_old_status
                )
            );
        END IF;
    END IF;

    IF v_service_id IS NOT NULL AND p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
        PERFORM public.recalculate_service_health(v_service_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------------
-- 5. RLS tightening — drop loose write policies, add elevated (owner|admin)
--    Self-SELECT and public catalog SELECT policies are intentionally kept.
-- ---------------------------------------------------------------------------

-- users: any user could UPDATE their own row (incl. balance, is_blocked)
DROP POLICY IF EXISTS "users_policy" ON public.users;
DROP POLICY IF EXISTS "Admins can manage users" ON public.users;
CREATE POLICY "elevated_admins_manage_users" ON public.users
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- orders: self-INSERT/UPDATE/DELETE (self-ledger writes) removed
DROP POLICY IF EXISTS "orders_policy" ON public.orders;
DROP POLICY IF EXISTS "Admins can manage orders" ON public.orders;
CREATE POLICY "elevated_admins_manage_orders" ON public.orders
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- transactions: self-INSERT/UPDATE/DELETE (fake deposits/refunds) removed
DROP POLICY IF EXISTS "transactions_policy" ON public.transactions;
DROP POLICY IF EXISTS "Admins can manage transactions" ON public.transactions;
DROP POLICY IF EXISTS "Admins can view transactions" ON public.transactions;
CREATE POLICY "elevated_admins_manage_transactions" ON public.transactions
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- services: ANY authenticated user could modify/delete active services
DROP POLICY IF EXISTS "services_policy" ON public.services;
DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
CREATE POLICY "elevated_admins_manage_services" ON public.services
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- providers: any admin_roles row (incl. viewer) could read api_key / mutate
DROP POLICY IF EXISTS "providers_policy" ON public.providers;
DROP POLICY IF EXISTS "Admins can manage providers" ON public.providers;
CREATE POLICY "elevated_admins_manage_providers" ON public.providers
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- settings: referral/gateway config writes
DROP POLICY IF EXISTS "settings_manage" ON public.settings;
DROP POLICY IF EXISTS "Admins can manage settings" ON public.settings;
CREATE POLICY "elevated_admins_manage_settings" ON public.settings
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- fx_rates: conversion-rate writes
DROP POLICY IF EXISTS "fx_rates_manage" ON public.fx_rates;
DROP POLICY IF EXISTS "Admins can manage fx_rates" ON public.fx_rates;
CREATE POLICY "elevated_admins_manage_fx_rates" ON public.fx_rates
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- payment_gateways: enable/disable + fee writes
DROP POLICY IF EXISTS "Admins can manage gateways" ON public.payment_gateways;
CREATE POLICY "elevated_admins_manage_gateways" ON public.payment_gateways
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- promos: discount-code writes
DROP POLICY IF EXISTS "Admins can manage promos" ON public.promos;
CREATE POLICY "elevated_admins_manage_promos" ON public.promos
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- referrals: per-owner bonus rows (money)
DROP POLICY IF EXISTS "referrals_policy" ON public.referrals;
DROP POLICY IF EXISTS "Admins can manage referrals" ON public.referrals;
CREATE POLICY "elevated_admins_manage_referrals" ON public.referrals
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- gateway_limits: per-day/per-transaction payment caps
DROP POLICY IF EXISTS "Admins can manage gateway limits" ON public.gateway_limits;
CREATE POLICY "elevated_admins_manage_gateway_limits" ON public.gateway_limits
    FOR ALL TO authenticated
    USING (public.check_is_elevated_admin())
    WITH CHECK (public.check_is_elevated_admin());

-- gateway_audit_log: forged audit rows by low-privilege admins
DROP POLICY IF EXISTS "Admins can create audit logs" ON public.gateway_audit_log;
CREATE POLICY "elevated_admins_create_gateway_audit" ON public.gateway_audit_log
    FOR INSERT TO authenticated
    WITH CHECK (public.check_is_elevated_admin());

-- ---------------------------------------------------------------------------
-- POST-CHECK 1 — elevated helper exists and is pinned (expect 1 row, secdef).
-- ---------------------------------------------------------------------------
SELECT n.nspname, p.proname, p.prosecdef, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'check_is_elevated_admin';

-- ---------------------------------------------------------------------------
-- POST-CHECK 2 — RPC signatures + pins (gateway fns gain p_admin_id;
-- sync_order_status keeps its 8-arg form; all three pinned).
-- ---------------------------------------------------------------------------
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('update_gateway_status', 'update_gateway_fees', 'sync_order_status')
ORDER BY p.proname;

-- ---------------------------------------------------------------------------
-- POST-CHECK 3 — on hardened tables, the only remaining write policies must
-- be the elevated_* ones (expect all rows to start with 'elevated_').
-- ---------------------------------------------------------------------------
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('users', 'orders', 'transactions', 'services', 'providers',
                    'settings', 'fx_rates', 'payment_gateways', 'promos',
                    'referrals', 'gateway_limits', 'gateway_audit_log')
  AND cmd <> 'SELECT'
ORDER BY tablename, policyname;

-- ---------------------------------------------------------------------------
-- POST-CHECK 4 — gateway audit FK now targets auth.users (expect 1 row).
-- ---------------------------------------------------------------------------
SELECT c.conname, pg_get_constraintdef(c.oid) AS def
FROM pg_constraint c
WHERE c.conrelid = 'public.gateway_audit_log'::regclass
  AND c.contype = 'f'
  AND c.conname = 'gateway_audit_log_admin_id_fkey';

-- ---------------------------------------------------------------------------
-- POST-CHECK 5 — gateway_audit_log remains empty (repoint was data-free).
-- ---------------------------------------------------------------------------
SELECT COUNT(*) AS gateway_audit_rows FROM public.gateway_audit_log;
