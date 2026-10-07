# Supabase remediation drafts

These files live outside `supabase/migrations/` on purpose — the Supabase CLI applies
*every* `.sql` file in `migrations/`, so placing them there would let `supabase db push`
execute unreviewed changes. Approved drafts are **promoted** into `migrations/` under a new
timestamp prefix; the review copy stays here as the audit trail.

## Status

| Draft | Severity | Status | What it fixes |
|---|---|---|---|
| `DRAFT_S1_purge_service_role_key.sql` | **Critical** | **Blocked — needs key rotation** | Live service-role JWT is committed to git. Rewrites the affected function bodies to read the key from the vault. |
| `DRAFT_S4_revoke_anon_function_exec.sql` | **Critical** | ✅ Applied as `20261007000009` | Every function in `public` was `EXECUTE`-able by anyone holding the anon key. `get_vault_secret()` let anon read secrets; `increment_balance` / `process_successful_deposit` / `create_order_atomic_v2` let anon mint money. |
| `DRAFT_S5_enable_rls_on_internal_tables.sql` | **High** | ✅ Applied as `20261007000007` | `webhook_logs`, `idempotency` and `service_health_history` never got `ENABLE ROW LEVEL SECURITY`, so anon could read and delete deposit-idempotency evidence. |
| `DRAFT_S2_admin_roles_hardening.sql` | **High** | **Still a draft** | `admin_roles` carries `FOR ALL USING (public.is_admin())`, so any admin can INSERT/UPDATE themselves to `owner`. Held back because it needs an owner row verified first or admins can lose access. |
| `DRAFT_S3_search_path_harden.sql` | **Medium** | **Still a draft** | 90 of 99 `SECURITY DEFINER` definitions have no `SET search_path`. Held back — a 90-function rewrite is a large blast radius. |
| `DRAFT_D2_query_path_indexes.sql` | **High** | ✅ Applied as `20261007000002` | Admin orders/deposits/tickets and mini-app tickets/notifications sorted/filtered on unindexed columns. |
| `DRAFT_D5_foreign_key_indexes.sql` | **Medium** | ✅ Applied as `20261007000003` | 10 unindexed FK columns, incl. `orders(service_id)` and `services(provider_id)`. |
| `DRAFT_D6_orders_trigger_dedup.sql` | **Medium** | ✅ Applied as `20261007000006` | `update_user_loyalty_and_stats()` fired twice per order insert; the cleanup migration missed `on_order_change_update_stats`. |
| `DRAFT_D7_realtime_publication.sql` | **Medium** | ✅ Applied as `20261007000005` | `tickets`, `ticket_messages`, `notifications` were subscribed by the mini-app but absent from `supabase_realtime`, so those channels never fired. |
| `DRAFT_D1_replica_identity.sql` | **Medium** | **Still a draft** | 7 tables set `REPLICA IDENTITY FULL`; 5 have no realtime subscriber reading `payload.old`. |
| `DRAFT_D9_cron_consolidation.sql` | **Medium** | **Still a draft** | 4 jobs collide in the top-of-hour slot. Held back — job names must be confirmed against `cron.job` on the remote before unscheduling anything. |
| `DRAFT_D10_health_decay_index.sql` | **Low** | ✅ Applied as `20261007000004` | `refresh_stale_services_health()` seq-scans `public.services` every hour. |
| `DRAFT_D11_admin_dashboard_aggregates.sql` | **Medium** | ✅ Applied as `20261007000008` | RPC backing `src/app/admin/page.tsx`, replacing two full-table pulls with one aggregate. |
| _(new)_ `get_top_services` | **Medium** | ✅ Applied as `20261007000001` | The RPC called at `src/app/admin/reports/page.tsx:37` did not exist anywhere, so the reports page always fell back to pulling up to 1000 orders into JS. |

`DRAFT_D11` has matching application code (`src/app/admin/page.tsx`), which calls the RPC
first and **falls back to the old queries if the RPC is missing or errors** — deploying
either side alone is safe.

## Mandatory action that is NOT a migration — S1 key rotation

The literal has been purged from the working tree (8 files, 10 occurrences: the sync/cron
fallbacks in the migrations plus `consolidated/full_schema.sql`) and `README.md` no longer
tells people to paste `full_schema.sql` into a live project. **The key is still in git
history, so rotation is the real fix and remains outstanding:**

1. Supabase Dashboard → Settings → API → **Regenerate** the service_role key.
2. Store the new value in the database vault so no SQL carries it:
   ```sql
   SELECT vault.create_secret('<new-key>', 'SUPABASE_SERVICE_ROLE_KEY');
   ```
3. Update the new value in `.env`, `.env.local` and `bot/.env` (all three currently hold
   the old value).
4. Only then apply `DRAFT_S1` — it rewrites the function bodies to read the vault. Running
   it before the vault entry exists would break the sync/cron helpers.
5. Re-run the verification queries at the bottom of `DRAFT_S1`; both must return 0.

## Remaining recommended order

S1 (after rotation) → S2 → S3 → D9 → D1.

## Post-apply verification

Every migration ends with a **POST-CHECK** query block. The live database was additionally
verified over PostgREST after the push:

```
anon  GET  /rest/v1/services                    -> 200   (public reads intact)
anon  GET  /rest/v1/tickets                     -> 200 []
anon  GET  /rest/v1/webhook_logs                -> 401 42501  (revoked + RLS)
anon  GET  /rest/v1/service_health_history      -> 401 42501  (revoked + RLS)
anon  GET  /rest/v1/idempotency                 -> 401 42501  (revoked + RLS)
anon  POST /rest/v1/rpc/is_admin                -> 200 false   (policy helper re-exposed)
anon  POST /rest/v1/rpc/get_top_services        -> 401 42501  (service-role only)
anon  POST /rest/v1/rpc/admin_dashboard_aggregates -> 401 42501
anon  POST /rest/v1/rpc/increment_balance       -> 404 PGRST202 (hidden from anon)
role POST /rest/v1/rpc/get_top_services         -> 200 [ ... ]
role POST /rest/v1/rpc/admin_dashboard_aggregates -> 200 { ... }
role GET  /rest/v1/webhook_logs, /orders        -> 200   (service path intact)
```

## Findings that were checked and are NOT defects

Recorded here so they are not re-reported on the next audit pass:

- **"Per-gateway update loop" (D4b) does not exist.** `src/features/gateways/actions.ts`
  issues exactly one RPC per admin action (`update_gateway_status`, `update_gateway_fees`).
- **The loops in `src/features/admin/actions.ts:239` and
  `src/app/api/miniapp/payments/check/route.ts:76` are not N+1** — they are sequential
  fallbacks against external Heleket endpoints that `break` on first success.
- **`media_library`, `announcements`, `settings`, `promos`, `providers`, `referrals`,
  `admin_roles`, `fx_rates`, `crypto_payment_settings`, `gateway_limits`, `idempotency`
  have no secondary index** — all are small, configuration-sized tables.
- **No generated columns call a function**, so revoking `EXECUTE` cannot break a
  `GENERATED ALWAYS AS` expression. (S4's allowlist still scans view bodies and CHECK
  constraints, which *are* evaluated as the querying role.)
