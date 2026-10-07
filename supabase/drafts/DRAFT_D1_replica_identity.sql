-- =============================================================================
-- DRAFT_D1 — revert REPLICA IDENTITY FULL where nothing reads payload.old
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
--
-- FINDING
-- -------
-- 20260111220000_set_replica_identity_full.sql sets REPLICA IDENTITY FULL on
-- platforms, categories, services, announcements, orders, users, transactions.
-- (consolidated/full_schema.sql:1221-1228 additionally sets it on notifications.)
-- Nothing ever resets it.
--
-- With REPLICA IDENTITY FULL, every UPDATE and DELETE writes the complete old tuple
-- into WAL instead of just the key, and every realtime subscriber receives the
-- complete old row. On high-churn tables (orders, users, transactions) that is a
-- direct I/O and realtime-bandwidth cost.
--
-- It was set so realtime handlers could read payload.old.<column>. Auditing every
-- `payload.old` read under src/ gives:
--
--   services, platforms, categories, announcements
--     -> NO realtime subscriber at all in src/ (grep for `table: '` yields only
--        transactions, orders, users, tickets, ticket_messages, notifications).
--        FULL is pure cost here. Additionally the mini-app's four `global-*`
--        channels were removed from MiniAppContent.tsx in this change set, so these
--        tables now have no subscriber even from the client side.
--
--   orders   MiniAppContent.tsx:834  payload.old.id            (DELETE — PK only)
--            MiniAppContent.tsx:749  old: payload.old          (console.log only)
--            -> safe under DEFAULT: payload.old still contains the primary key.
--
--   transactions
--            MiniAppContent.tsx:911  oldTx.status !== 'success'
--            MiniAppContent.tsx:924  payload.old.id
--            deposits-client.tsx:57  payload.old.id
--            -> NOT safe under DEFAULT: payload.old.status would become undefined
--               and change the branch at :911. KEEP FULL.
--
--   users    MiniAppContent.tsx:956  payload.old.balance
--            MiniAppContent.tsx:970  payload.old.completed_order_count
--            -> NOT safe under DEFAULT. KEEP FULL.
--
-- WHAT THIS DRAFT DOES
-- --------------------
-- Reverts 5 tables to DEFAULT. Leaves users and transactions at FULL because two
-- handlers read non-key columns from payload.old.
--
-- OPTIONAL, NOT INCLUDED — if you also want to stop paying realtime WAL for
-- services/platforms/categories/announcements entirely, drop them from the realtime
-- publication (they have no subscribers):
--
--   ALTER PUBLICATION supabase_realtime DROP TABLE public.services;
--   ALTER PUBLICATION supabase_realtime DROP TABLE public.platforms;
--   ALTER PUBLICATION supabase_realtime DROP TABLE public.categories;
--   ALTER PUBLICATION supabase_realtime DROP TABLE public.announcements;
--
-- That is a separate decision: it means a future subscriber must re-add them.

BEGIN;

ALTER TABLE public.platforms      REPLICA IDENTITY DEFAULT;
ALTER TABLE public.categories     REPLICA IDENTITY DEFAULT;
ALTER TABLE public.services       REPLICA IDENTITY DEFAULT;
ALTER TABLE public.announcements  REPLICA IDENTITY DEFAULT;
ALTER TABLE public.orders         REPLICA IDENTITY DEFAULT;

-- Deliberately left at FULL:
--   ALTER TABLE public.users          REPLICA IDENTITY FULL;  -- payload.old.balance / .completed_order_count
--   ALTER TABLE public.transactions   REPLICA IDENTITY FULL;  -- payload.old.status

-- Only relevant if consolidated/full_schema.sql was applied:
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'notifications'
  ) THEN
    -- notifications: payload.old is only ever read for .id (MiniAppContent.tsx:1088)
    EXECUTE 'ALTER TABLE public.notifications REPLICA IDENTITY DEFAULT';
  END IF;
END;
$$;

COMMIT;

-- =============================================================================
-- VERIFICATION
-- =============================================================================
-- SELECT c.relname, c.relreplident
--   FROM pg_class c
--   JOIN pg_namespace n ON n.oid = c.relnamespace
--  WHERE n.nspname = 'public'
--    AND c.relname IN ('platforms','categories','services','announcements',
--                      'orders','users','transactions','notifications')
--  ORDER BY c.relname;
--
-- Expected: 'd' for platforms, categories, services, announcements, orders,
--           notifications;  'f' for users, transactions.
