-- ============================================================================
-- DRAFT_D6_orders_trigger_dedup.sql
-- REVIEW ONLY. Never auto-applied. supabase/drafts/ is deliberately outside
-- supabase/migrations/ so `supabase db push` cannot pick it up.
--
-- FILING: Supabase data/IO finding D6 (MEDIUM, re-derived).
--
-- PROBLEM — `update_user_loyalty_and_stats()` fires TWICE on every row inserted
-- into `public.orders`, so each order insert issues two identical
-- `UPDATE users SET ...` statements against the single hottest row in the
-- database (the ordering user's row), plus a third write from the
-- completed-order-count trigger.
--
-- HOW IT WAS DERIVED — replaying all 143 migrations in filename order and
-- applying every `CREATE TRIGGER` / `DROP TRIGGER ... ON public.orders`, the
-- surviving set on `public.orders` is exactly 6:
--
--   BEFORE UPDATE  update_orders_updated_at               -> update_updated_at_column
--   AFTER INSERT   on_order_change_update_stats           -> update_user_loyalty_and_stats   <- DUPLICATE
--   AFTER INSERT   tr_order_status_change_health          -> on_order_status_change_recalculate_health
--   AFTER INSERT   tr_update_user_stats_consolidated      -> update_user_loyalty_and_stats
--   AFTER INSERT   trigger_order_status_change_notify     -> on_order_status_change_notify
--   AFTER INSERT   update_user_completed_order_count_trigger -> update_user_completed_order_count
--
-- ROOT CAUSE — 20260123000001_cleanup_order_triggers.sql ("Cleanup redundant
-- triggers on orders table and consolidate into one") dropped four legacy
-- names (tr_update_user_stats, on_order_completed_loyalty, on_order_created_stats,
-- trigger_update_user_loyalty) and created tr_update_user_stats_consolidated,
-- but it never dropped `on_order_change_update_stats`, which 20260114210000_
-- fix_total_spent_and_recalculate.sql had re-created. The duplication therefore
-- survived the migration that existed to remove it.
--
-- WHY DROPPING `on_order_change_update_stats` IS SAFE
--   Both triggers are `AFTER INSERT ... FOR EACH ROW` on the same table and
--   both execute the SAME function, `public.update_user_loyalty_and_stats()`,
--   with the same NEW row. Their effects are therefore identical; one is
--   strictly redundant. The consolidated trigger is kept because it fires on
--   `INSERT OR UPDATE OF status OR DELETE`, i.e. it is a superset: it also
--   handles referral rewards when an order reaches `completed`, which the
--   INSERT-only duplicate does not. Dropping the narrower trigger loses
--   nothing.
--
-- NOT TOUCHED (deliberately):
--   - `tr_order_status_change_health` and `trigger_order_status_change_notify`
--     are distinct responsibilities (health decay state, Telegram notification).
--   - `update_user_completed_order_count_trigger` maintains
--     `users.completed_order_count`, a column `update_user_loyalty_and_stats`
--     does not own. NOTE: this counter drifts (see D8) — there is a
--     `repair_completed_order_counts()` function for exactly that reason.
--     Merging it into the consolidated trigger is a separate, riskier change
--     and is left out of this draft on purpose.
--   - `update_orders_updated_at` (BEFORE UPDATE) is correct as-is.
--
-- POST-APPLY: this draft will make the AFTER INSERT count 4.
-- ============================================================================

BEGIN;

DROP TRIGGER IF EXISTS on_order_change_update_stats ON public.orders;

COMMIT;

-- ----------------------------------------------------------------------------
-- POST-CHECK 1 — expect exactly 4 AFTER INSERT and 1 BEFORE UPDATE, and
-- `update_user_loyalty_and_stats` to appear exactly once.
-- ----------------------------------------------------------------------------
SELECT tgname                        AS trigger_name,
       tgtype & 66 = 66              AS is_after_insert,
       pg_get_triggerdef(oid)        AS definition
FROM pg_trigger
WHERE tgrelid = 'public.orders'::regclass
  AND NOT tgisinternal
ORDER BY tgname;

-- ----------------------------------------------------------------------------
-- POST-CHECK 2 — no executor function may be referenced by more than one
-- trigger on `public.orders`. Expect zero rows.
-- ----------------------------------------------------------------------------
SELECT pg_get_functiondef(p.oid) IS NOT NULL AS unused,
       p.proname                             AS executor,
       count(*)                              AS times_fired_per_insert
FROM pg_trigger t
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE t.tgrelid = 'public.orders'::regclass
  AND NOT t.tgisinternal
  AND (t.tgtype & 66) = 66
GROUP BY p.proname
HAVING count(*) > 1;

-- ----------------------------------------------------------------------------
-- INVENTORY ONLY — where this function is still wired up, so a reviewer can
-- confirm no other table duplicates it. (Read-only.)
-- ----------------------------------------------------------------------------
SELECT c.relname AS table_name,
       t.tgname  AS trigger_name,
       pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_proc p ON p.oid = t.tgfoid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND p.proname = 'update_user_loyalty_and_stats'
  AND NOT t.tgisinternal
ORDER BY c.relname, t.tgname;
