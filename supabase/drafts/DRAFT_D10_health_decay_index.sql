-- =============================================================================
-- DRAFT_D10 — index the hourly service-health decay scan
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
--
-- FINDING
-- -------
-- 20260113100000_service_health_decay.sql:68-93 defines
-- public.refresh_stale_services_health() and schedules it hourly as the pg_cron job
-- `refresh-service-health` (line 104, '0 * * * *').
--
-- The body is a single set-based UPDATE — good, there is no per-row loop and it does
-- NOT call recalculate_service_health(p_service_id). Its cost is the scan itself:
--
--     WHERE (health_metrics->>'last_updated' IS NULL
--            OR (NOW() - (health_metrics->>'last_updated')::TIMESTAMPTZ) > INTERVAL '12 hours')
--       AND health_status IN ('POOR', 'FAIR', 'Unknown')
--
-- * The leading predicate is a JSONB extraction + cast, so it is not sargable and no
--   expression index can serve the OR.
-- * There is no index on health_status either. The services indexes that exist are
--   idx_services_sort_order (20260103000001:9), idx_services_category_platform
--   (20260115002000:37) and idx_services_popularity (20260115003000:285).
-- * Consequence: a sequential scan of the whole public.services table every hour.
--
-- Work is bounded — a row matches once, gets health_status moved out of
-- {'POOR','FAIR','Unknown'} and last_updated bumped — so the UPDATE volume is small.
-- The recurring cost is purely the scan.
--
-- FIX
-- ---
-- A partial index on the ANDed conjunct lets the planner touch only candidate rows
-- and apply the JSONB filter to those. This is the cheapest correct fix and requires
-- no schema or function change.
--
-- Written non-concurrent so it can sit inside a migration transaction. On a large
-- services table run it on its own instead, outside a transaction, to avoid holding
-- an ACCESS EXCLUSIVE lock:
--
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_services_health_decay_target ...

CREATE INDEX IF NOT EXISTS idx_services_health_decay_target
  ON public.services (health_status, (health_metrics->>'last_updated'))
  WHERE health_status IN ('POOR', 'FAIR', 'Unknown');

-- Optional, only if profiling shows the partial index is still too wide (i.e. most
-- rows really are POOR/FAIR/Unknown). This makes the temporal branch sargable on its
-- own, at the cost of a schema change plus a trigger to keep it in sync:
--
--   ALTER TABLE public.services
--     ADD COLUMN health_last_updated_at timestamptz
--     GENERATED ALWAYS AS ((health_metrics->>'last_updated')::timestamptz) STORED;
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_services_health_last_updated
--     ON public.services (health_last_updated_at)
--     WHERE health_status IN ('POOR', 'FAIR', 'Unknown');
--
-- A STORED generated column cannot be added to a large table without a full rewrite,
-- so treat that as a separate, reviewed change.

ANALYZE public.services;

-- =============================================================================
-- VERIFICATION
-- =============================================================================
-- EXPLAIN (ANALYZE, BUFFERS)
-- UPDATE public.services
--    SET health_status = CASE WHEN health_status = 'POOR' THEN 'READY'
--                             WHEN health_status = 'FAIR' THEN 'GOOD'
--                             WHEN health_status = 'Unknown' THEN 'NEW'
--                             ELSE health_status END,
--        health_metrics = jsonb_set(health_metrics, '{last_updated}', to_jsonb(NOW()))
--  WHERE (health_metrics->>'last_updated' IS NULL
--         OR (NOW() - (health_metrics->>'last_updated')::TIMESTAMPTZ) > INTERVAL '12 hours')
--    AND health_status IN ('POOR', 'FAIR', 'Unknown');
--
-- Before: Seq Scan on services
-- After : Index Scan using idx_services_health_decay_target
--
-- Also worth confirming with DRAFT_D9: refresh-service-health no longer fires in the
-- same second as sync-balances-every-hour and check-pending-payments.
