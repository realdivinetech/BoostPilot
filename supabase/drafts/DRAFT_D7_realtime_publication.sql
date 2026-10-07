-- ============================================================================
-- DRAFT_D7_realtime_publication.sql
-- REVIEW ONLY. Never auto-applied. supabase/drafts/ is deliberately outside
-- supabase/migrations/ so `supabase db push` cannot pick it up.
--
-- FILING: Supabase data/IO finding D7 (MEDIUM, re-derived).
--
-- PROBLEM — the mini-app subscribes to Postgres changes on tables that were
-- never added to the `supabase_realtime` publication, so those channels open
-- and then deliver nothing, forever. The client waits on events that the
-- server is not configured to send.
--
--   Publication currently contains (from the migrations):
--     announcements, categories, orders, platforms, services, transactions, users
--   Tables referenced by `.channel(...).on('postgres_changes', {table: ...})`
--   in src/:
--     notifications, orders, ticket_messages, tickets, transactions, users
--   => SUBSCRIBED BUT NEVER PUBLISHED: notifications, ticket_messages, tickets
--
--   Consumer sites include:
--     src/features/miniapp/components/tabs/NotificationsTab.tsx (live updates)
--     src/features/miniapp/components/MiniAppContent.tsx (ticket + notification
--       channels), including the `fetchInitialDataRef` refresh handlers wired
--       to those channels.
--
-- IMPACT — support ticket status changes and new notifications only appear in
-- the mini-app after a manual refresh or the next polling interval; the code
-- that looks like it delivers them live never fires.
--
-- FIX — add the three tables. Safe because:
--   * `supabase_realtime` is Supabase's own publication; adding a table only
--     starts streaming its WAL. `tickets` and `notifications` are small,
--     `ticket_messages` grows only with support conversations.
--   * Every writer of these tables is server-side (admin client / service
--     role); no new write path is opened.
--   * Nothing in this repo reads `old:` record data from these tables, so the
--     default REPLICA IDENTITY (PK-only old tuple) is sufficient. Do NOT set
--     REPLICA IDENTITY FULL here — that would contradict DRAFT_D1, which
--     reverts over-broad FULL identities.
--
-- PREREQUISITE: none. Independent of S1/S4/S5.
-- ============================================================================

BEGIN;

ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS public.tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS public.ticket_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE IF NOT EXISTS public.notifications;

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-CHECK — the three tables must be present.
-- ----------------------------------------------------------------------------
SELECT c.relname,
       c.relreplident AS replica_identity   -- 'd' = default (expected), 'f' = full
FROM pg_publication_tables pt
JOIN pg_class c ON c.oid = pt.srelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE pt.pubname = 'supabase_realtime'
  AND n.nspname = 'public'
ORDER BY c.relname;

-- Tables in the publication that have RLS enabled but zero policies would be
-- silent; expect this to return nothing for tickets/ticket_messages/notifications
-- only if policies exist. (Read-only diagnostic.)
SELECT c.relname
FROM pg_publication_tables pt
JOIN pg_class c ON c.oid = pt.srelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE pt.pubname = 'supabase_realtime'
  AND n.nspname = 'public'
  AND c.relrowsecurity
  AND NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = n.nspname AND p.tablename = c.relname
  );
