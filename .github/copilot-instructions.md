# BoostPilot Copilot Instructions

**BoostPilot** is a Social Media Marketing (SMM) platform with three interconnected layers: Telegram Bot (Python), Web Admin Dashboard (Next.js), and backend services (Supabase Edge Functions + PostgreSQL).

## Architecture Overview

### Three-Tier System

1. **Telegram Bot** (`bot/`) — User-facing interface
   - FastAPI webhook server + python-telegram-bot (PTB)
   - Handlers organized by feature (onboarding, orders, wallet, tickets, promo)
   - Calls Supabase edge functions for business logic via HTTP or direct DB queries

2. **Web Dashboard** (`src/`) — Next.js 14 admin interface
   - Server actions in `src/features/*/actions.ts` for backend mutations
   - Admin role-based access control (owner/admin/moderator)
   - Real-time data fetching via Supabase client
   - App Router with middleware authentication

3. **Backend Services** (`supabase/`) — Serverless functions + database
   - PostgreSQL with RLS policies for tenant isolation
   - Edge functions for payment processing, order sync, FX conversion
   - Unified schema with enums for order_status, user_loyalty_tier, etc.
   - Cron jobs for periodic reconciliation via `pg_cron`

### Data Flow Pattern

```
User Action (Telegram/Web) → Validation → State Mutation (Supabase) 
  → Supabase RLS Enforcement → Edge Function (optional) 
  → External API (Heleket, SMM provider) → Webhook Response
```

## Key Database Patterns

### Tables & Relationships
- **users**: balance (USD), loyalty_tier, currency, total_spent_usd
- **orders**: references service_id, user_id; tracks qty, charge, remaining, start_count
- **services**: belongs to provider, has base_price (USD), category, min/max quantity
- **transactions**: immutable audit trail (add_fund, order_charge, refund, reward)
- **admin_roles**: email-based access control
- **fx_rates**: target_currency, rate, spread_pct (5-minute cache in bot code)

### Critical RLS Policies
- Users can read only their own data
- Admins can read/write via `check_is_admin()` function
- Service Role Key bypasses RLS (used by bot and Edge Functions)
- Policies checked in `src/lib/auth.ts` before mutations

## Developer Workflows

### Running the Bot Locally
```bash
cd bot
pip install -r requirements.txt
# Set .env: TELEGRAM_TOKEN, SUPABASE_URL, SUPABASE_KEY, BOT_INTERNAL_KEY
python main.py
# Runs on PORT 8080 by default; webhook at /webhook
```

### Running the Dashboard
```bash
npm install
npm run dev  # http://localhost:3000
npm run lint && npm run typecheck  # Pre-commit checks
npm test     # Vitest (single fork, globals=true, jsdom environment)
```

### Supabase Setup
```bash
# Deploy edge functions
supabase functions deploy place_order
supabase functions deploy webhook_heleket

# Run migrations (local SQL Editor or CLI)
# Migrations in supabase/migrations/ apply in numeric order
```

## Code Patterns & Conventions

### Server Actions (Next.js)
Every feature has `src/features/{feature}/actions.ts`:
```typescript
'use server';
import { getAdminContext, canAccess } from '@/lib/auth';
export async function updateResource(id: string, data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'feature-name')) throw new Error('Unauthorized');
  // Mutation logic
}
```

### Telegram Handlers
Handlers in `bot/handlers/{feature}.py` use ConversationHandler + MessageHandler:
- State management via `context.user_data` and conversation states
- Database queries via `supabase` client (configured in `bot/database.py`)
- FX conversion uses cached `_get_fx_rate()` function with 5-min TTL
- Async/await pattern: `async def handler(update, context)`

### Edge Function Pattern
- Located in `supabase/functions/{function_name}/`
- Shared utilities in `supabase/functions/_shared/`
- Security: Validate JWT, use Service Role Key for sensitive ops
- Return HTTP responses (200 = success, 4xx/5xx = error)

### Testing
- **Next.js**: `src/**/*.test.ts` files, run with `npm test`
- **Bot**: `bot/tests/` with pytest (not yet integrated into CI)
- Vitest config: single fork pool, 8GB max heap, `globals: true` (no import needed)

## Critical Integration Points

### Bot ↔ Supabase
- Direct: `supabase.table('users').select()` for reads/writes
- Edge Functions: HTTP POST to `https://{supabase-url}/functions/v1/{fn-name}`
- Auth: Uses Service Role Key to bypass RLS; validate `BOT_INTERNAL_KEY` for webhook security

### Dashboard ↔ Supabase
- Client-side: `createClient()` in `src/lib/supabase/server.ts`
- Admin-only: `createAdminClient()` for sensitive mutations
- Revalidation: `revalidatePath()` after mutations in server actions

### Telegram ↔ External Payment (Heleket)
- Bot initiates deposit via `create_payment_link()` handler
- User completes payment with Heleket
- Webhook response → `webhook_heleket` edge function → `add_funds_with_conversion()`
- FX applied server-side (user_currency × fx_rate × (1 + spread_pct))

## Project-Specific Conventions

1. **Balance Management**: Always stored in USD internally; FX conversion on user-facing display
2. **Order State Machine**: pending → processing → completed (or failed/refunded/partial)
3. **Idempotency**: `place_order` uses idempotency_keys table to prevent duplicate charges
4. **Audit Logging**: All order changes logged to order_audit_logs; transactions are immutable
5. **Currency Display**: User.currency field drives which fx_rate row is used for conversion
6. **Admin Authorization**: Check role in action, log attempt if denied for security audit
7. **Webhook Security**: All bot webhooks validated with `BOT_INTERNAL_KEY` header

## File Structure Checklist

**Bot Logic**: `bot/handlers/` — one file per feature domain
**Admin Pages**: `src/app/admin/` — Next.js routes
**Shared Auth**: `src/lib/auth.ts` + `src/lib/auth-db.ts` + `src/lib/auth-shared.ts`
**Edge Functions**: `supabase/functions/{function}/index.ts`
**Migrations**: `supabase/migrations/` — always numbered in chronological order
**Features (Next.js)**: `src/features/{feature}/actions.ts` — server actions only

## Common Debugging Steps

1. Check `BOT_INTERNAL_KEY` length (min 32 chars) before pushing orders
2. FX rates: Verify `fx_rates` table has rows for all user currencies
3. Admin access denied? Verify email in `admin_roles` table matches JWT claim
4. Order failed? Check `order_audit_logs` and `transactions` for root cause
5. Webhook not received? Validate request headers include `Authorization: Bearer {BOT_INTERNAL_KEY}`
