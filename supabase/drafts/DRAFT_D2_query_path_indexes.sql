-- ============================================================================
-- DRAFT_D2_query_path_indexes.sql
-- REVIEW ONLY. Never auto-applied. supabase/drafts/ is deliberately outside
-- supabase/migrations/ so `supabase db push` cannot pick it up.
--
-- FILING: Supabase data/IO finding D2 (HIGH, re-derived).
--
-- PROBLEM — admin and mini-app list queries sort/filter on columns that have no
-- usable index, so each page load is a sequential scan + sort of the whole table.
-- Verified by reading the query sites and the index catalog:
--
--   1. src/app/admin/orders/page.tsx:21-23
--        .from('orders').order('created_at', {ascending:false})   -- no filter
--      Existing idx_orders_user_created (user_id, created_at) is unusable:
--      the leading column is never supplied.
--   2. src/app/admin/deposits/page.tsx:23-44
--        .from('transactions').eq('type','add_fund').order('created_at', desc)
--      transactions has 7 indexes; every one leads with user_id or reference.
--   3. src/app/admin/tickets/page.tsx:24-26
--        .from('tickets').order('created_at', desc)               -- no filter
--      `tickets` has ZERO indexes besides its primary key.
--   4. src/app/api/miniapp/tickets/route.ts:29-30
--        .from('tickets').eq('user_id', ...).order('created_at', desc)
--   5. src/features/miniapp/components/tabs/NotificationsTab.tsx:84-87
--        .from('notifications').order('created_at', desc).limit(50)
--      `notifications` has ZERO indexes besides its primary key.
--   6. media_library / announcements admin grids order by created_at with no
--      index (columns confirmed present in the CREATE TABLE bodies).
--
-- Each index below was checked against the migration catalog: the column exists
-- and no index with that column in the leading position exists today.
--
-- COST NOTE (reviewer decision): `transactions` is the hottest write table
-- (every deposit and order). The two indexes there are the main write cost of
-- this draft. If write amplification matters more than the deposits page, keep
-- idx_transactions_type_created_at (it is the actual query) and drop
-- idx_transactions_created_at.
-- ============================================================================

BEGIN;

-- --- orders: admin list ------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_orders_created_at
  ON public.orders (created_at DESC);

-- --- transactions: admin deposits list (type + date) -------------------------
CREATE INDEX IF NOT EXISTS idx_transactions_type_created_at
  ON public.transactions (type, created_at DESC);

-- --- transactions: unfiltered date-ordered scans (reports, dashboard) --------
CREATE INDEX IF NOT EXISTS idx_transactions_created_at
  ON public.transactions (created_at DESC);

-- --- tickets: admin list (unfiltered) ----------------------------------------
CREATE INDEX IF NOT EXISTS idx_tickets_created_at
  ON public.tickets (created_at DESC);

-- --- tickets: mini-app list (user + date) ------------------------------------
CREATE INDEX IF NOT EXISTS idx_tickets_user_created_at
  ON public.tickets (user_id, created_at DESC);

-- --- ticket_messages: thread by ticket, ordered ------------------------------
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_created
  ON public.ticket_messages (ticket_id, created_at);

-- --- notifications: mini-app tab (user + date, matches the RLS predicate
--     auth.uid() = user_id, so this index also speeds the policy check) ------
CREATE INDEX IF NOT EXISTS idx_notifications_user_created_at
  ON public.notifications (user_id, created_at DESC);

-- --- notifications: unfiltered tab query as written today --------------------
CREATE INDEX IF NOT EXISTS idx_notifications_created_at
  ON public.notifications (created_at DESC);

-- --- media_library / announcements admin grids -------------------------------
CREATE INDEX IF NOT EXISTS idx_media_library_created_at
  ON public.media_library (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_announcements_created_at
  ON public.announcements (created_at DESC);

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-CHECK: every proposed index must appear below.
-- ----------------------------------------------------------------------------
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'idx_orders_created_at',
    'idx_transactions_type_created_at',
    'idx_transactions_created_at',
    'idx_tickets_created_at',
    'idx_tickets_user_created_at',
    'idx_ticket_messages_ticket_created',
    'idx_notifications_user_created_at',
    'idx_notifications_created_at',
    'idx_media_library_created_at',
    'idx_announcements_created_at'
  )
ORDER BY tablename, indexname;
