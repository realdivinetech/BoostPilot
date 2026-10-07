-- ============================================================================
-- DRAFT_D5_foreign_key_indexes.sql
-- REVIEW ONLY. Never auto-applied. supabase/drafts/ is deliberately outside
-- supabase/migrations/ so `supabase db push` cannot pick it up.
--
-- FILING: Supabase data/IO finding D5 (MEDIUM, re-derived).
--
-- PROBLEM — foreign key columns are not indexed on the referencing side, so
-- (a) `ON DELETE` / `ON UPDATE` cascade checks seq-scan the *referenced* table,
-- (b) every "child rows for this parent" read seq-scans the child table, and
-- (c) join-back reads like
--       .select('*, users(username), services(name, providers(name))')
--     (src/app/admin/orders/page.tsx:22) pay for it per row.
--
-- Derived by scanning every `REFERENCES` / `FOREIGN KEY` clause across 143
-- migrations and subtracting indexes whose leading column matches, plus PK and
-- UNIQUE constraints. Every (table, column) pair below was additionally
-- confirmed to exist in the CREATE TABLE body.
--
-- INTENTIONALLY EXCLUDED (already indexed — no action needed):
--   provider_balances(provider_id) -> idx_provider_balances_provider_id
--   promo_usages(user_id)          -> idx_promo_usages_user_code
--   favorites(user_id)             -> idx_favorites_user_service
--   users(referred_by)             -> idx_users_referred_by
--   orders(user_id), transactions(user_id), announcement_views(user_id), ...
--
-- INTENTIONALLY EXCLUDED (unindexed FKs on tables that stay tiny, so the index
-- costs more in write overhead than it saves; add later if these grow):
--   gateway_limits(gateway_id), gateway_daily_stats(gateway_id),
--   idempotency_keys(user_id)
--
-- INCLUSION ORDER: the first six are the ones with a real read path today.
-- ============================================================================

BEGIN;

-- services -> providers : every admin/service listing groups by provider
CREATE INDEX IF NOT EXISTS idx_services_provider_id
  ON public.services (provider_id);

-- orders -> services : admin order list joins services(name) (orders is the
-- largest table in the database; the FK is also checked on every service row
-- touched by a cascade or an update)
CREATE INDEX IF NOT EXISTS idx_orders_service_id
  ON public.orders (service_id);

-- ticket_messages -> tickets : ticket detail thread + the aggregate
--   .select('*, ticket_messages(count)') on src/app/admin/tickets/page.tsx:25
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id
  ON public.ticket_messages (ticket_id);

-- notifications -> users : the RLS predicate `auth.uid() = user_id`
CREATE INDEX IF NOT EXISTS idx_notifications_user_id
  ON public.notifications (user_id);

-- service_health_history -> services : health history reads and the hourly
-- decay writer both key on service_id
CREATE INDEX IF NOT EXISTS idx_service_health_history_service_id
  ON public.service_health_history (service_id);

-- order_audit_logs -> orders : audit trail lookup per order
CREATE INDEX IF NOT EXISTS idx_order_audit_logs_order_id
  ON public.order_audit_logs (order_id);

-- categories -> platforms : category listing per platform
CREATE INDEX IF NOT EXISTS idx_categories_platform_id
  ON public.categories (platform_id);

-- promo_usages -> promos : redemption checks are per code
CREATE INDEX IF NOT EXISTS idx_promo_usages_promo_code
  ON public.promo_usages (promo_code);

-- favorites -> services : catalogue fan-out
CREATE INDEX IF NOT EXISTS idx_favorites_service_id
  ON public.favorites (service_id);

-- referrals -> users : referral tree walk
CREATE INDEX IF NOT EXISTS idx_referrals_owner_user_id
  ON public.referrals (owner_user_id);

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-CHECK: every proposed index must appear below.
-- ----------------------------------------------------------------------------
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'idx_services_provider_id',
    'idx_orders_service_id',
    'idx_ticket_messages_ticket_id',
    'idx_notifications_user_id',
    'idx_service_health_history_service_id',
    'idx_order_audit_logs_order_id',
    'idx_categories_platform_id',
    'idx_promo_usages_promo_code',
    'idx_favorites_service_id',
    'idx_referrals_owner_user_id'
  )
ORDER BY tablename;

-- Remaining unindexed FKs after this draft runs (expect only the
-- intentionally-skipped small-table ones plus `private.*`):
SELECT conrelid::regclass::text AS table_name,
       a.attname                AS column_name
FROM pg_constraint c
JOIN unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
WHERE c.contype = 'f'
  AND c.connamespace = 'public'::regnamespace
  AND NOT EXISTS (
    SELECT 1
    FROM pg_index i
    WHERE i.indrelid = c.conrelid
      AND i.indkey[0] = k.attnum
  )
ORDER BY 1, 2;
