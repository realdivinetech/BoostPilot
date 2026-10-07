-- =============================================================================
-- DRAFT_D11 — admin dashboard aggregates RPC (backing for src/app/admin/page.tsx)
-- =============================================================================
-- REVIEW ONLY. Not applied. See ../README.md.
--
-- FINDING
-- -------
-- src/app/admin/page.tsx runs two queries that pull an entire table into Node.js
-- only to reduce it to a single number:
--
--   :80  adminSupabase.from('users').select('balance, currency')
--          -> no filter, no limit  -> every user row, summed at :114
--   :85  adminSupabase.from('transactions')
--          .select('amount, currency, metadata')
--          .eq('type','add_fund').eq('status','success')
--          -> no date filter, no limit -> every successful deposit ever, summed at :166
--
-- Both grow without bound. This draft moves the two sums into SQL so the page gets
-- one JSON object instead of two full-table payloads.
--
-- The 14-day series (chargesRes :67, depositsRes :73, both .limit(10000)) are
-- date-bounded and already capped, so they are intentionally left alone.
--
-- DEPLOYMENT ORDER
-- ----------------
-- The code change in src/app/admin/page.tsx calls this RPC first and falls back to
-- the existing queries when the RPC is missing or errors. Deploy the code either
-- before or after this draft — behaviour is identical until both are live.

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_dashboard_aggregates()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    -- Matches admin/page.tsx:114 — sum(public.users.balance).
    'total_users_balance_usd',
      (SELECT COALESCE(SUM(u.balance), 0)::numeric
         FROM public.users u),

    -- Matches admin/page.tsx:166-177 — per-row:
    --   metadata.payment_amount_usd if present, else amount when currency is USD/absent,
    --   else amount divided by the effective FX rate (rate * (1 + spread_pct/100)),
    --   falling back to a divisor of 1 when the rate is missing or non-positive.
    'lifetime_deposits_usd',
      (SELECT COALESCE(SUM(
                CASE
                  WHEN t.metadata ->> 'payment_amount_usd' IS NOT NULL
                       AND t.metadata ->> 'payment_amount_usd' ~ '^-?[0-9]+(\.[0-9]+)?$'
                    THEN (t.metadata ->> 'payment_amount_usd')::numeric
                  WHEN t.currency IS NULL OR t.currency = 'USD'
                    THEN COALESCE(t.amount, 0)
                  ELSE COALESCE(t.amount, 0) / NULLIF(
                         CASE
                           WHEN x.rate IS NOT NULL AND x.rate > 0
                             THEN x.rate * (1 + COALESCE(x.spread_pct, 0) / 100.0)
                           ELSE 1
                         END, 0)
                END
              ), 0)::numeric
         FROM public.transactions t
         LEFT JOIN LATERAL (
                SELECT r.rate, r.spread_pct
                  FROM public.fx_rates r
                 WHERE r.target_currency = t.currency
                 LIMIT 1
              ) x ON TRUE
        WHERE t.type = 'add_fund'
          AND t.status = 'success')
  );
$$;

-- Aggregates only. No anon/authenticated access: the dashboard reads through the
-- service-role client (src/lib/supabase/admin.ts).
REVOKE ALL ON FUNCTION public.admin_dashboard_aggregates() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_dashboard_aggregates() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_aggregates() TO service_role;

COMMIT;

-- =============================================================================
-- VERIFICATION — compare against the current JS-side sums before switching over
-- =============================================================================
-- SELECT public.admin_dashboard_aggregates();
--
-- Cross-check (should match to the cent):
--   SELECT SUM(balance) FROM public.users;
--   SELECT SUM(
--     CASE
--       WHEN metadata ->> 'payment_amount_usd' IS NOT NULL
--            AND metadata ->> 'payment_amount_usd' ~ '^-?[0-9]+(\.[0-9]+)?$'
--         THEN (metadata ->> 'payment_amount_usd')::numeric
--       WHEN currency IS NULL OR currency = 'USD' THEN COALESCE(amount, 0)
--       ELSE COALESCE(amount, 0) /
--            NULLIF(CASE WHEN r.rate IS NOT NULL AND r.rate > 0
--                        THEN r.rate * (1 + COALESCE(r.spread_pct, 0) / 100.0)
--                        ELSE 1 END, 0)
--     END)
--     FROM public.transactions t
--     LEFT JOIN LATERAL (SELECT rate, spread_pct FROM public.fx_rates
--                          WHERE target_currency = t.currency LIMIT 1) r ON TRUE
--    WHERE t.type = 'add_fund' AND t.status = 'success';
--
-- Confirm no anon access:
--   SELECT has_function_privilege('anon', 'public.admin_dashboard_aggregates()', 'EXECUTE');  -- must be false
