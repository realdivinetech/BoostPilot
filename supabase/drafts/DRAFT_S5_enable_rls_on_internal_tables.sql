-- ============================================================================
-- DRAFT_S5_enable_rls_on_internal_tables.sql
-- REVIEW ONLY. Never auto-applied. supabase/drafts/ is deliberately outside
-- supabase/migrations/ so `supabase db push` cannot pick it up.
--
-- FILING: Supabase security finding S5 (HIGH, re-derived).
--
-- PROBLEM
--   35 `CREATE TABLE` statements exist across 143 migrations; only 31 tables
--   have `ENABLE ROW LEVEL SECURITY`. These three are wide open:
--     - public.webhook_logs            (20260331000000_advanced_health_and_
--                                       webhooks.sql:6-17)
--     - public.service_health_history  (same migration, lines 20-28)
--     - public.idempotency             (webhook idempotency guard)
--   Supabase ships default table ACLs granting ALL on `public` tables to
--   `anon` and `authenticated`, and there is not a single `REVOKE` or
--   `ALTER DEFAULT PRIVILEGES` in any migration. With RLS disabled, anon can
--   therefore read, insert and DELETE every row of these tables.
--
--   Impact, concretely:
--     - webhook_logs holds gateway webhook payloads. `anon` can delete rows,
--       which lets an attacker suppress the deposit re-arm path in
--       process_webhook_deposit_atomic (20260426000000_fix_webhook_
--       idempotency_function.sql:26-37,51-60) by clearing the idempotency
--       evidence for an already-paid transaction.
--     - idempotency is the deposit idempotency guard. Anon can truncate it and
--       replay a processed deposit.
--     - service_health_history is an unauthenticated read of provider uptime
--       history (information disclosure, low severity on its own).
--
-- WHY ENABLING RLS BREAKS NOTHING
--   `ENABLE ROW LEVEL SECURITY` without FORCE leaves the table owner exempt,
--   so every SECURITY DEFINER function, every pg_cron job (runs as postgres)
--   and every server route keeps working. anon/authenticated get zero policies,
--   which is exactly the intent. Verified callers are all service-side:
--     - src/features/services/actions.ts:165  -> admin.from('service_health_history')
--     - supabase/functions/webhook_heleket/index.ts:88,217,243 -> service key
--     - supabase/functions/webhook_korapay/index.ts:48,126      -> service key
--     - idempotency: no caller in src/, bot/ or supabase/functions/
--   No client, route or edge function reads these tables with the anon key.
--
-- WHY NOT `FORCE ROW LEVEL SECURITY`
--   FORCE also binds the owner, which would block the SECURITY DEFINER webhook
--   and idempotency functions owned by postgres. Not worth it: with zero
--   policies, anon already has no access.
--
-- WHY `private.provider_logs` AND `private.system_config` ARE NOT INCLUDED
--   They live in schema `private`, which is never granted USAGE to anon or
--   authenticated (only `GRANT USAGE ON SCHEMA private TO service_role`,
--   20240523000000_initial_schema.sql:291), so anon cannot reach them.
--
-- PREREQUISITE: none. Independent of S1/S4.
-- ============================================================================

BEGIN;

ALTER TABLE public.webhook_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_health_history ENABLE ROW LEVEL SECURITY;

-- Belt and braces: drop the default anon/authenticated table ACLs outright, so
-- a future policy-less regression or a future `GRANT ALL` cannot re-open them.
REVOKE ALL ON TABLE public.webhook_logs           FROM anon, authenticated;
REVOKE ALL ON TABLE public.idempotency            FROM anon, authenticated;
REVOKE ALL ON TABLE public.service_health_history FROM anon, authenticated;

-- Explicitly keep the service path alive (REVOKE above only touched anon and
-- authenticated, but this documents the intent for reviewers).
GRANT ALL ON TABLE public.webhook_logs           TO service_role;
GRANT ALL ON TABLE public.idempotency            TO service_role;
GRANT ALL ON TABLE public.service_health_history TO service_role;

-- Intentionally NO policies are created: nothing on the anon or authenticated
-- role should touch these tables. If a future feature needs to read
-- service_health_history from the mini-app, add a scoped
--   CREATE POLICY ... FOR SELECT TO anon USING (true);
-- rather than disabling RLS.

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-CHECK. Each row must report rls_enabled = true and 0 anon policies.
-- ----------------------------------------------------------------------------
SELECT c.relname,
       c.relrowsecurity  AS rls_enabled,
       c.relforcerowsec  AS rls_forced,
       (SELECT count(*) FROM pg_policies p
         WHERE p.schemaname = 'public' AND p.tablename = c.relname
           AND (p.roles @> ARRAY['anon']::name[] OR p.roles = ARRAY['public']::name[]))
         AS anon_policies
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND NOT c.relrowsecurity
ORDER BY 1;
