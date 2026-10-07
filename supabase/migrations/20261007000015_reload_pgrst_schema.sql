-- =============================================================================
-- 20261007000015_reload_pgrst_schema.sql
--
-- After 14 migrations of DDL in one batch (policies, REPLICA IDENTITY, cron
-- rescheduling, and 39 CREATE OR REPLACE FUNCTION calls from 000014), the Data
-- API returned PGRST002 "Could not query the database for the schema cache" for
-- every request. PostgREST reloads its catalog cache automatically, but it does
-- so by polling and it had not converged, so the whole REST surface was 503 while
-- the database itself was healthy (the Supabase CLI could query it in ~4s).
--
-- This is the documented manual reload trigger. Harmless to send more than once.
-- =============================================================================

NOTIFY pgrst, 'reload schema';

-- Post-check: PostgREST should switch from 503/PGRST002 to a normal response.
-- See supabase/drafts/README.md § Post-apply verification.
