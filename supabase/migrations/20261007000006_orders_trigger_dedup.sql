
-- PROMOTED from supabase/drafts/ (review copy retained there for the audit trail).
--


DROP TRIGGER IF EXISTS on_order_change_update_stats ON public.orders;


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
SELECT p.proname                             AS executor,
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
