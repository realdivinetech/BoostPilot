
-- PROMOTED from supabase/drafts/ (review copy retained there for the audit trail).
--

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
