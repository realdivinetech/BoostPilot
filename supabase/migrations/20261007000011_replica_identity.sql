-- =============================================================================
-- 20261007000011_replica_identity.sql
-- PROMOTED from supabase/drafts/DRAFT_D1_replica_identity.sql
--
-- FINDING
-- -------
-- 20260111220000_set_replica_identity_full.sql sets REPLICA IDENTITY FULL on
-- platforms, categories, services, announcements, orders, users and transactions
-- (consolidated/full_schema.sql also sets it on notifications). Nothing resets it.
--
-- With REPLICA IDENTITY FULL every UPDATE and DELETE writes the complete old tuple
-- into WAL instead of just the key, and every realtime subscriber receives the
-- complete old row — a direct I/O and realtime-bandwidth cost on high-churn tables.
--
-- It exists so realtime handlers can read payload.old.<column>. Auditing every
-- `payload.old` read under src/:
--
--   services, platforms, categories, announcements
--     -> no realtime handler reads payload.old for these, and the mini-app's
--        global-* channels were removed from MiniAppContent.tsx.
--        FULL is pure cost. -> DEFAULT
--
--   orders     MiniAppContent.tsx  payload.old.id (DELETE) -> safe under DEFAULT
--              MiniAppContent.tsx  console.log only
--                                    -> DEFAULT
--
--   notifications  MiniAppContent.tsx payload.old.id (DELETE) -> DEFAULT
--
--   transactions   MiniAppContent.tsx payload.old.status (branch on old status)
--                  MiniAppContent.tsx payload.old.id
--                  deposits-client.tsx payload.old.id
--                  -> NOT safe under DEFAULT: payload.old.status would become
--                     undefined and change the branch. KEEP FULL.
--
--   users          MiniAppContent.tsx payload.old.balance
--                  MiniAppContent.tsx payload.old.completed_order_count
--                  -> NOT safe under DEFAULT. KEEP FULL.
-- =============================================================================

ALTER TABLE public.platforms      REPLICA IDENTITY DEFAULT;
ALTER TABLE public.categories     REPLICA IDENTITY DEFAULT;
ALTER TABLE public.services       REPLICA IDENTITY DEFAULT;
ALTER TABLE public.announcements  REPLICA IDENTITY DEFAULT;
ALTER TABLE public.orders         REPLICA IDENTITY DEFAULT;

-- Deliberately left at FULL:
--   ALTER TABLE public.users          REPLICA IDENTITY FULL;  -- payload.old.balance / .completed_order_count
--   ALTER TABLE public.transactions   REPLICA IDENTITY FULL;  -- payload.old.status

-- notifications: only ever read for .id, so safe either way.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'notifications'
  ) THEN
    EXECUTE 'ALTER TABLE public.notifications REPLICA IDENTITY DEFAULT';
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- POST-CHECK — 'f' only for users and transactions.
-- ----------------------------------------------------------------------------
SELECT c.relname, c.relreplident
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('platforms','categories','services','announcements',
                    'orders','users','transactions','notifications')
ORDER BY c.relname;
