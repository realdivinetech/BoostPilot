
-- PROMOTED from supabase/drafts/ (review copy retained there for the audit trail).
--

DO $$
DECLARE
  v_allow oid[] := ARRAY[]::oid[];
  v_new   oid[];
  r       record;
  d       int;
BEGIN
  ---------------------------------------------------------------- (a) policies
  FOR r IN
    SELECT coalesce(qual, '') || ' ' || coalesce(with_check, '') AS q
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    SELECT coalesce(array_agg(DISTINCT p.oid), ARRAY[]::oid[]) INTO v_new
    FROM regexp_matches(r.q, '([a-z_][a-z0-9_]*)\s*\(', 'gi') AS mm(fn)
    JOIN pg_proc p
      ON lower(p.proname) = lower(mm.fn[1])
    JOIN pg_namespace n
      ON n.oid = p.pronamespace AND n.nspname = 'public';

    v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);
  END LOOP;

  ------------------------------------------------------------------ (b) views
  -- Views and CHECK constraints are evaluated with the querying role's
  -- privileges, so a public helper referenced by either must stay executable.
  FOR r IN
    SELECT pg_get_viewdef(c.oid, true) AS q
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
  LOOP
    SELECT coalesce(array_agg(DISTINCT p.oid), ARRAY[]::oid[]) INTO v_new
    FROM regexp_matches(r.q, '([a-z_][a-z0-9_]*)\s*\(', 'gi') AS mm(fn)
    JOIN pg_proc p
      ON lower(p.proname) = lower(mm.fn[1])
    JOIN pg_namespace n
      ON n.oid = p.pronamespace AND n.nspname = 'public';

    v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);
  END LOOP;

  ---------------------------------------------------- (a) CHECK constraints
  FOR r IN
    SELECT pg_get_constraintdef(con.oid) AS q
    FROM pg_constraint con
    JOIN pg_namespace n ON n.oid = con.connamespace
    WHERE n.nspname = 'public' AND con.contype = 'c'
  LOOP
    SELECT coalesce(array_agg(DISTINCT p.oid), ARRAY[]::oid[]) INTO v_new
    FROM regexp_matches(r.q, '([a-z_][a-z0-9_]*)\s*\(', 'gi') AS mm(fn)
    JOIN pg_proc p
      ON lower(p.proname) = lower(mm.fn[1])
    JOIN pg_namespace n
      ON n.oid = p.pronamespace AND n.nspname = 'public';

    v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);
  END LOOP;

  ----------------------------------------------------------------- (c) triggers
  SELECT coalesce(array_agg(DISTINCT t.tgfoid), ARRAY[]::oid[]) INTO v_new
  FROM pg_trigger t
  JOIN pg_proc p    ON p.oid = t.tgfoid
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE NOT t.tgisinternal AND n.nspname = 'public';

  v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);

  ------------------------------------------------- (a/c) two levels of callees
  FOR d IN 1..2 LOOP
    SELECT coalesce(array_agg(DISTINCT p.oid), ARRAY[]::oid[]) INTO v_new
    FROM unnest(v_allow) AS a(oid)
    CROSS JOIN LATERAL regexp_matches(
             pg_get_functiondef(a.oid),
             '([a-z_][a-z0-9_]*)\s*\(', 'gi') AS mm(fn)
    JOIN pg_proc p
      ON lower(p.proname) = lower(mm.fn[1])
    JOIN pg_namespace n
      ON n.oid = p.pronamespace AND n.nspname = 'public';

    v_allow := v_allow || coalesce(v_new, ARRAY[]::oid[]);
  END LOOP;

  -- Deduplicate. (array_agg(unnest(...)) is rejected — a set-returning function
  -- cannot appear inside an aggregate — so unnest has to be the FROM item.)
  SELECT coalesce(array_agg(DISTINCT v_oid), ARRAY[]::oid[]) INTO v_allow
  FROM unnest(v_allow) AS v_oid;

  ------------------------------------------------------------------- the fix
  REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
  REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
  GRANT  EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

  IF to_regnamespace('private') IS NOT NULL THEN
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
    REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA private FROM anon, authenticated;
    GRANT  EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO service_role;
  END IF;

  ------------------------------------------------ restore the non-negotiables
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind = 'f'          -- never GRANT ON FUNCTION an aggregate/window
      AND p.oid = ANY (v_allow)
  LOOP
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role',
      r.sig);
  END LOOP;

  RAISE NOTICE 'S4: % function(s) re-exposed to anon/authenticated, remainder revoked',
    COALESCE(array_length(v_allow, 1), 0);
END $$;

-- Functions created AFTER this migration would again default to PUBLIC.
-- Scoped to the role that runs this migration (postgres in Supabase migrations).
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- POST-CHECK (informational, harmless to run repeatedly). The first query MUST
-- return only the allowlisted policy/trigger helpers. The second must be empty.
-- ----------------------------------------------------------------------------
SELECT p.oid::regprocedure::text AS still_anon_executable
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND has_function_privilege('anon', p.oid, 'EXECUTE')
ORDER BY 1;

SELECT p.oid::regprocedure::text AS anon_can_mint_or_read_secrets
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('increment_balance', 'add_funds_with_conversion',
                    'decrement_balance', 'process_successful_deposit',
                    'process_crypto_payment', 'create_order_atomic',
                    'create_order_atomic_v2', 'reconcile_user_balance',
                    'get_vault_secret', 'change_user_currency',
                    'sync_order_status', 'update_gateway_fees',
                    'update_gateway_status')
  AND has_function_privilege('anon', p.oid, 'EXECUTE')
ORDER BY 1;
