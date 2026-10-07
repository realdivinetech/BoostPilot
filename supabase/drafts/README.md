# Supabase remediation drafts

These files live outside `supabase/migrations/` on purpose — the Supabase CLI applies
*every* `.sql` file in `migrations/`, so placing them there would let `supabase db push`
execute unreviewed changes. Approved drafts are **promoted** into `migrations/` under a new
timestamp prefix; the review copy stays here as the audit trail.

## Status

| Draft | Severity | Status | What it fixes |
|---|---|---|---|
| `DRAFT_S1_purge_service_role_key.sql` | **Critical** | ⚠️ **Accepted risk — deferred** (see S1 section below) | Live service-role JWT is committed to git. Rewrites the affected function bodies to read the key from the vault. |
| `DRAFT_S4_revoke_anon_function_exec.sql` | **Critical** | ✅ Applied as `20261007000009` | Every function in `public` was `EXECUTE`-able by anyone holding the anon key. `get_vault_secret()` let anon read secrets; `increment_balance` / `process_successful_deposit` / `create_order_atomic_v2` let anon mint money. |
| `DRAFT_S5_enable_rls_on_internal_tables.sql` | **High** | ✅ Applied as `20261007000007` | `webhook_logs`, `idempotency` and `service_health_history` never got `ENABLE ROW LEVEL SECURITY`, so anon could read and delete deposit-idempotency evidence. |
| `DRAFT_S2_admin_roles_hardening.sql` | **High** | ✅ Applied as `20261007000010` | `admin_roles` carried `FOR ALL USING (public.is_admin())`, so any admin could INSERT/UPDATE themselves to `owner`. Now owner-only writes + self-row read. |
| `DRAFT_S3_search_path_harden.sql` | **Medium** | ✅ Applied as `20261007000013` (no-op) then `20261007000014` | 39 `SECURITY DEFINER` definitions had no `SET search_path`. `000013` was a no-op — its `regexp_replace(..., ';\s*$')` guard expected a trailing terminator `pg_get_functiondef()` does not emit, so all 39 were skipped. `000014` appends the clause as a plain string instead: **39 hardened, 0 failed.** Scope narrowed to `public` + `private` only. |
| `DRAFT_D2_query_path_indexes.sql` | **High** | ✅ Applied as `20261007000002` | Admin orders/deposits/tickets and mini-app tickets/notifications sorted/filtered on unindexed columns. |
| `DRAFT_D5_foreign_key_indexes.sql` | **Medium** | ✅ Applied as `20261007000003` | 10 unindexed FK columns, incl. `orders(service_id)` and `services(provider_id)`. |
| `DRAFT_D6_orders_trigger_dedup.sql` | **Medium** | ✅ Applied as `20261007000006` | `update_user_loyalty_and_stats()` fired twice per order insert; the cleanup migration missed `on_order_change_update_stats`. |
| `DRAFT_D7_realtime_publication.sql` | **Medium** | ✅ Applied as `20261007000005` | `tickets`, `ticket_messages`, `notifications` were subscribed by the mini-app but absent from `supabase_realtime`, so those channels never fired. |
| `DRAFT_D1_replica_identity.sql` | **Medium** | ✅ Applied as `20261007000011` | 5 tables reset to `REPLICA IDENTITY DEFAULT`; `users` and `transactions` deliberately kept FULL because `payload.old.balance` / `.completed_order_count` / `.status` are read by `MiniAppContent.tsx`. |
| `DRAFT_D9_cron_consolidation.sql` | **Medium** | ✅ Applied as `20261007000012` | 4 jobs collided in the top-of-hour slot. Jobs re-timed to distinct minutes at their original cadence; the legacy `sync-orders-every-minute` job was found and removed. `check-pending-payments` was **not** scheduled on this database (reported by the migration, not silently skipped). |
| `DRAFT_D10_health_decay_index.sql` | **Low** | ✅ Applied as `20261007000004` | `refresh_stale_services_health()` seq-scans `public.services` every hour. |
| `DRAFT_D11_admin_dashboard_aggregates.sql` | **Medium** | ✅ Applied as `20261007000008` | RPC backing `src/app/admin/page.tsx`, replacing two full-table pulls with one aggregate. |
| _(new)_ `get_top_services` | **Medium** | ✅ Applied as `20261007000001` | The RPC called at `src/app/admin/reports/page.tsx:37` did not exist anywhere, so the reports page always fell back to pulling up to 1000 orders into JS. |

`DRAFT_D11` has matching application code (`src/app/admin/page.tsx`), which calls the RPC
first and **falls back to the old queries if the RPC is missing or errors** — deploying
either side alone is safe.

## S1 key rotation — accepted risk, deferred

**Decision 2026-10-07: deferred by choice, not blocked.** The repository is private with a
single owner, so the residual exposure of the key sitting in git history was judged
acceptable. Recorded here so a later audit pass does not re-report it.

The literal is already purged from the working tree (8 files, 10 occurrences: the sync/cron
fallbacks in the migrations plus `consolidated/full_schema.sql`), and the top-level
`README.md` no longer tells people to paste `full_schema.sql` into a live project. **The key
remains in git history.**

### What actually forces this, and when

Supabase removes the legacy `anon` / `service_role` keys at the **end of 2026**, so the swap
is mandatory regardless of the leak — at that point every `eyJ…` in `.env`, `.env.local`,
`bot/.env`, the Vercel project env vars and the bot server's `.env` stops working at once.
Doing it then closes S1 as a side effect.

> **Correction:** an earlier version of this section said to click **Regenerate** on the
> `service_role` key. That control no longer exists — Supabase's docs state it is "no longer
> possible to rotate the legacy anon, service and JWT secrets". Current procedure:

1. Dashboard → **Project Settings → API Keys** → **Publishable and secret API keys** tab →
   **Create new API keys**. Non-breaking — the new keys are added alongside the legacy ones
   and nothing goes down:
   - `sb_publishable_…` replaces `anon`
   - `sb_secret_…` replaces `service_role`
2. Replace the values in `.env`, `.env.local`, `bot/.env`, **the Vercel project env vars and
   the bot server's `.env`**. `NEXT_PUBLIC_*` is baked at build time, so the Next app needs a
   redeploy. Store the secret key in the vault so no SQL carries it:
   ```sql
   SELECT vault.create_secret('<sb_secret_…>', 'SUPABASE_SERVICE_ROLE_KEY');
   ```
3. Apply `DRAFT_S1` — it rewrites the function bodies to read from the vault. Running it
   before the vault entry exists would break the sync/cron helpers.
4. Re-run the verification queries at the bottom of `DRAFT_S1`; both must return 0.
5. **Deactivate the legacy keys** in Settings → API Keys (reversible). This is the step that
   actually kills the leaked key — until it runs, the JWT in git history is still valid.

## Remaining recommended order

**Nothing actionable.** Every draft in this directory is applied. S1 is deferred by decision;
its trigger is Supabase's end-of-2026 legacy-key removal, not a human TODO.

## Promoted-file conventions

- Timestamps are `202610070000NN` in the order S2 → D1 → D9 → S3 (`000010`–`000014`).
- **`BEGIN;` / `COMMIT;` must be stripped when promoting.** The Supabase CLI wraps each
  migration in its own transaction; embedded ones have failed pushes before.
- The `-v2` suffix on `000014` exists because `000013` reported success while changing
  nothing. Always confirm a migration's `NOTICE` counts, not just its exit status.

## Incident migrations — `20261007000015`–`000023` (Data API outage)

Not from this draft set. Immediately after `000014`, every `/rest/v1/*` request began
returning **503 PGRST002** ("Could not query the database for the schema cache"), which
took the Telegram bot down (`bot` log: `GET /rest/v1/users → 503`). Nine migrations were
added while isolating it. Apart from `000015`'s `NOTIFY` and `000022`'s conditional re-pin
they are read-only.

| # | Purpose | Outcome |
|---|---|---|
| `000015` | `NOTIFY pgrst, 'reload schema'` | no change |
| `000016` | read `authenticator`'s `pgrst.db_schemas` + check `pg_namespace` | **documented cause ruled out** — all 5 candidate schemas exist, no override set |
| `000017` | connection audit | **ruled out** — 15/60 connections, `authenticator` holds 2 live sessions, no idle-in-transaction, no runaway query |
| `000018` | catalog sweep (functions, arg defaults, views, constraints, generated columns, `information_schema`) | **ruled out** — 0 failures everywhere |
| `000019` | privileges + relation bloat | catalog bloat modest; reported `_http_response` = 331 MB |
| `000020` | time trivial queries | **cause located** — `count(*)` on `public.services` (1080 rows) took **4573 ms**, a `pg_proc` scan **11 s**, while `select1` = 0.1 ms and `pg_class` = 0.6 ms |
| `000021` | sizes, live cron schedule, D1/S2/S3 post-checks | cron schedules correct, legacy job gone, D1/S3 confirmed; `000019`'s 331 MB figure **did not reproduce** (`_http_response` is 32 kB / 394 rows) — only `cron.job_run_details` (103 MB) held up |
| `000022` | scope split + policy audit + `get_top_services` signature | **S3 complete** — 0 unpinned `SECURITY DEFINER`; the 6 unpinned are `INVOKER`, out of scope by design |
| `000023` | full text of the 5 `admin_roles` policies | all `roles={authenticated}`; every write gated by `check_is_owner()` |

### Resolution

The Data API recovered when the project was **paused and resumed**. Immediately after:

```
count(*) public.services   4573 ms  ->  3.68 ms     (1243x)
pg_cron                    7 consecutive `job startup timeout` failures -> 9.6 ms success
GoTrue health              502 -> 200
```

So this was **database/resource exhaustion, not PostgREST configuration** — every
documented `PGRST002` cause had already been ruled out. During the outage a migration
push also failed with `FATAL: Failed to connect to database: timeout`, and auth degraded
to 502; both cleared on restart.

Two caveats on the evidence gathered while degraded:

- The churn figures from `000019` (`orders` 1.3 M updates, `providers` 1.17 M seq scans)
  are **cumulative since stats were reset**, not measurements of the failing window — the
  restart reset them. They do not identify a runaway writer.
- The 331 MB `_http_response` figure could not be reproduced after recovery. What
  actually starved the database (CPU vs. disk I/O) was never captured; it would have to
  come from **Dashboard → Database → Metrics** if this recurs.

### Recurrence playbook

1. **Pause → resume the project first.** That is what fixed it, and it stops PostgREST's
   retry storm from compounding the load.
2. Do **not** push migrations while it is unhealthy — every `db push` triggers a schema
   reload, which re-runs the introspection query that is already failing.
3. Capture **Dashboard → Database → Metrics** and **Logs → Data API** before further
   diagnostics.

## Post-apply verification

Every migration ends with a **POST-CHECK** query block. The live database was additionally
verified over PostgREST after the push:

```
anon  GET  /rest/v1/services/categories/platforms -> 200   (public read path intact)
anon  GET  /rest/v1/announcements/settings        -> 200
anon  GET  /rest/v1/tickets                       -> 200 []
anon  GET  /rest/v1/admin_roles                 -> 401 42501  (S2: anon grant revoked)
anon  GET  /rest/v1/orders                      -> 200 []     (RLS-scoped, empty for anon)
anon  GET  /rest/v1/webhook_logs                -> 401 42501  (revoked + RLS)
anon  GET  /rest/v1/service_health_history      -> 401 42501  (revoked + RLS)
anon  GET  /rest/v1/idempotency                 -> 401 42501  (revoked + RLS)
anon  POST /rest/v1/rpc/check_is_owner          -> 200 false  (narrow helper, scoped)
anon  POST /rest/v1/rpc/get_top_services        -> 401 42501  (service-role only)
anon  POST /rest/v1/rpc/admin_dashboard_aggregates -> 401 42501
anon  POST /rest/v1/rpc/increment_balance       -> 404 PGRST202 (hidden from anon)
svc   GET  /rest/v1/admin_roles                 -> 200 [ owner row ]  (S2 keeps owner readable)
svc   POST /rest/v1/rpc/get_top_services        -> 200 [ ... ]
svc   POST /rest/v1/rpc/admin_dashboard_aggregates -> 200 { ... }
svc   GET  /rest/v1/webhook_logs, /orders       -> 200   (service path intact)
```

Re-run over PostgREST after the pause/resume, all green. Note `get_top_services` takes
its argument positionally — the probe must not send `?n=1`, which produces `PGRST100`.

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
