
-- PROMOTED from supabase/drafts/ (review copy retained there for the audit trail).
--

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
