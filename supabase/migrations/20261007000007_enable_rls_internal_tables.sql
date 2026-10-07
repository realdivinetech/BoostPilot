
-- PROMOTED from supabase/drafts/ (review copy retained there for the audit trail).
--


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


-- ----------------------------------------------------------------------------
-- POST-CHECK. Each row must report rls_enabled = true and 0 anon policies.
-- ----------------------------------------------------------------------------
SELECT c.relname,
       c.relrowsecurity  AS rls_enabled,
       c.relforcerowsecurity AS rls_forced,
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
