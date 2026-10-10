-- =============================================================================
-- 20261008000005_advisor_fix_all.sql
--
-- Completes the Supabase Advisor security remediation that 000002 deliberately
-- deferred. Every statement was ground-truthed first in a rolled-back
-- transaction (54-check battery: lint counts, anon/authenticated policy
-- evaluation on 20 tables, trigger firing after revokes, direct-RPC denial,
-- CREATE TRIGGER viability as postgres).
--
-- FINDINGS ADDRESSED
--
-- 1. [Info] "RLS enabled but no policies" on 4 internal tables --
--    public.idempotency_keys, public.service_health_history,
--    public.webhook_logs and private.system_config are service-role-only
--    (verified: every reader/writer is an edge function or the admin server
--    client, both on the service role; no anon/authenticated usage anywhere
--    in src/ or supabase/functions/). 000002 argued "deny-all by design", but
--    RLS on with zero policies is indistinguishable from a mistake and the
--    advisor keeps flagging it. Explicit service_role/owner policies make the
--    deny-all state visible and silence the lint; the vestigial
--    anon/authenticated grants on those three public tables are stripped so
--    the deny is enforced at the grant layer too.
--
-- 2. [Warning] "Public/Signed-In can execute SECURITY DEFINER" (0028/0029)
--    on 9 functions --
--    The four policy helpers (check_is_admin, check_is_elevated_admin,
--    check_is_owner, is_admin) move to the private schema. RLS policies bind
--    by OID, not by name, so all 34 policies that call them keep working
--    (verified: anon and authenticated SELECT on 20 tables all succeed
--    post-move), while PostgREST only exposes the public schema
--    (pgrst.db_schemas is unset => public only), so the RPC path closes for
--    anon/authenticated (verified: "permission denied for schema private")
--    and the advisor stops scanning them.
--    The two gateway functions reference check_is_elevated_admin() by name,
--    so they are re-created with the schema-qualified private. reference --
--    bodies otherwise identical to live; CREATE OR REPLACE preserves the
--    000004 ACLs (anon/authenticated EXECUTE stays revoked).
--    The five trigger functions cannot be moved: their triggers bind them by
--    name and earlier migrations created them in public. Their
--    PUBLIC/anon/authenticated EXECUTE is revoked instead. EXECUTE on a
--    trigger function is checked at CREATE TRIGGER time, not at firing time,
--    and postgres keeps owner EXECUTE -- verified live: service_role UPDATEs
--    still fire all four orders triggers post-revoke, and postgres can still
--    CREATE TRIGGER on them.
--
-- 3. [Pre-existing bug] "infinite recursion detected in policy for relation
--    admin_roles" -- NOT an advisor finding; discovered while ground-truthing.
--    admin_roles_policy's USING clause was a bare self-subquery
--    (jwt-email IN (SELECT email FROM admin_roles)), so any authenticated
--    SELECT on admin_roles re-entered its own policy forever. Because 15
--    other tables chain into admin_roles from their own policy quals, the
--    same error broke authenticated reads on announcements, audit_logs,
--    categories, tickets, notifications, promo_usages, platforms,
--    provider_balances, order_audit_logs, ticket_messages, idempotency, ...
--    Reproduced on untouched live before any change (baseline: authenticated
--    SELECT failed on 6 of 7 probed tables). Rewrite the qual to the
--    SECURITY DEFINER helper private.check_is_admin() -- same semantics
--    ("this JWT's email matches an admin row"), case-insensitive. Post-state:
--    authenticated SELECT succeeds on all 19 probed tables.
--
-- NOT ADDRESSED, WITH REASONS (aligned with 000002)
--
-- * 0014 "Extension in public: pg_net" -- retested: extrelocatable = false,
--   so ALTER EXTENSION pg_net SET SCHEMA is refused outright
--   ("extension pg_net does not support SET SCHEMA"), and pg_net also owns
--   the net schema, ruling out the other route. Every pg_net object already
--   lives in net; extnamespace = public is metadata only. Dropping and
--   recreating the extension would churn ~20 trigger/cron dependencies.
-- * bypassrls roles (supabase_etl_admin, supabase_read_only_user) -- platform
--   managed and not flagged by the official lints.
-- * Latent (pre-existing, invisible today): anon SELECT on
--   crypto_payment_settings / crypto_payments errors with "permission
--   denied for table admin_roles" because their roles={public} policies
--   contain a bare admin_roles subquery and anon has no admin_roles grant.
--   No client reads those tables (edge functions use the service role, which
--   bypasses RLS), so nothing is broken for users; recorded here so it is
--   not mistaken for a regression. Authenticated reads of both work after
--   part 3.
-- * Performance lints (0003 auth RLS initplan, 0005 unused indexes, 0006
--   multiple permissive policies, 0020 table bloat) -- separate advisor tab;
--   0005/0006 previously documented as stale/cosmetic in 000002.
-- =============================================================================

-- 1) explicit policies on the internal tables -------------------------------
-- (DROP IF EXISTS guards: parts of this file were applied manually via the
-- SQL Editor before the CLI ever ran it, so objects may already exist.)

DROP POLICY IF EXISTS idempotency_keys_service_full ON public.idempotency_keys;
CREATE POLICY idempotency_keys_service_full ON public.idempotency_keys
    FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_health_history_service_full ON public.service_health_history;
CREATE POLICY service_health_history_service_full ON public.service_health_history
    FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS webhook_logs_service_full ON public.webhook_logs;
CREATE POLICY webhook_logs_service_full ON public.webhook_logs
    FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS system_config_owner_full ON private.system_config;
CREATE POLICY system_config_owner_full ON private.system_config
    FOR ALL TO postgres USING (true) WITH CHECK (true);

REVOKE ALL ON public.idempotency_keys FROM anon, authenticated;
REVOKE ALL ON public.service_health_history FROM anon, authenticated;
REVOKE ALL ON public.webhook_logs FROM anon, authenticated;

-- 2) move policy helpers out of the PostgREST-exposed schema ----------------
-- (DO blocks: SET SCHEMA fails if the function already lives in private.)

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'public' AND p.proname = 'check_is_admin') THEN
        ALTER FUNCTION public.check_is_admin() SET SCHEMA private;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'public' AND p.proname = 'check_is_elevated_admin') THEN
        ALTER FUNCTION public.check_is_elevated_admin() SET SCHEMA private;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'public' AND p.proname = 'check_is_owner') THEN
        ALTER FUNCTION public.check_is_owner() SET SCHEMA private;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
               WHERE n.nspname = 'public' AND p.proname = 'is_admin') THEN
        ALTER FUNCTION public.is_admin() SET SCHEMA private;
    END IF;
END $$;

-- Gateway RPCs call check_is_elevated_admin() by name; re-create them with
-- the private. reference. Bodies are identical to live otherwise.

CREATE OR REPLACE FUNCTION public.update_gateway_fees(p_gateway_id uuid, p_fee_percentage numeric, p_fixed_fee_cents integer DEFAULT NULL::integer, p_reason text DEFAULT NULL::text, p_admin_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(success boolean, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
    ELSIF NOT private.check_is_elevated_admin() THEN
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
$function$;

CREATE OR REPLACE FUNCTION public.update_gateway_status(p_gateway_id uuid, p_new_status gateway_status, p_reason text DEFAULT NULL::text, p_admin_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(success boolean, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
    ELSIF NOT private.check_is_elevated_admin() THEN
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
$function$;

-- Trigger functions: revoke the public RPC path. Firing a trigger does not
-- re-check EXECUTE, postgres retains owner EXECUTE for CREATE TRIGGER, and
-- service_role retains EXECUTE (explicit grants / BYPASSRLS path).

REVOKE EXECUTE ON FUNCTION public.handle_referral_reward()
    FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_user_loyalty_and_stats()
    FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.on_order_status_change_notify()
    FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.on_order_status_change_recalculate_health()
    FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trigger_sync_orders_notification()
    FROM PUBLIC, anon, authenticated;

-- 3) break the admin_roles self-subquery recursion ---------------------------

DROP POLICY IF EXISTS admin_roles_policy ON public.admin_roles;

CREATE POLICY admin_roles_policy ON public.admin_roles
    FOR SELECT TO authenticated
    USING (private.check_is_admin());

-- PostgREST caches the exposed-schema list; the four helpers just left it.

NOTIFY pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- POST-CHECK 1 — the four security lints (expect 0 / 1 accepted / 0 / 0).
-- Run the lint queries from supabase/lints (0008, 0014, 0028, 0029) after
-- applying; 0014 (pg_net) is the only expected remainder.
-- ---------------------------------------------------------------------------

-- POST-CHECK 2 — helpers live only in private (expect 4 rows, all private).
SELECT n.nspname, p.proname
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.proname IN ('check_is_admin', 'check_is_elevated_admin', 'check_is_owner', 'is_admin')
ORDER BY 1, 2;

-- POST-CHECK 3 — anon/authenticated have NO execute on the trigger fns;
-- postgres and service_role keep it. (expect f f / t t / t t per row)
SELECT p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec,
       has_function_privilege('postgres', p.oid, 'EXECUTE') AS pg_exec,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS svc_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('handle_referral_reward', 'update_user_loyalty_and_stats',
                    'on_order_status_change_notify', 'on_order_status_change_recalculate_health',
                    'trigger_sync_orders_notification')
ORDER BY 1;

-- POST-CHECK 4 — anon still has no table grant on the internal tables.
-- (expect f, f, f)
SELECT 'idempotency_keys' AS tbl, has_table_privilege('anon', 'public.idempotency_keys', 'SELECT') AS anon_select
UNION ALL
SELECT 'service_health_history', has_table_privilege('anon', 'public.service_health_history', 'SELECT')
UNION ALL
SELECT 'webhook_logs', has_table_privilege('anon', 'public.webhook_logs', 'SELECT');
