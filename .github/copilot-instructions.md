# BoostPilot AI Coding Agent Instructions

## Architecture Overview

**BoostPilot** is a three-tier Social Media Marketing (SMM) platform:

- **Bot Layer** (`bot/`): Python Telegram bot (business logic, user interface, orchestration)
- **API Layer** (`supabase/functions/`): TypeScript Edge Functions (payment processing, webhooks, async jobs)
- **Frontend** (`src/`): Next.js 14 admin dashboard & Telegram miniapp UI
- **Database** (`supabase/migrations/`): PostgreSQL with RLS policies, audit logs, and complex denormalization

### Data Flow

1. **User Interactions** → Telegram bot receives command → Invokes Supabase DB queries or Edge Functions
2. **Orders** → Bot calls `place_order` Edge Function with `BOT_INTERNAL_KEY` header → Function validates, charges user, calls provider API
3. **Webhooks** → Payment provider (Heleket) posts to `webhook_heleket` Edge Function → Updates user balance
4. **Admin Panel** → Next.js app fetches user/order data via `@supabase/ssr` client with RLS policies
5. **Async Jobs** → Edge Functions (`fx_refresh`, `sync_orders`, `reconciliation`) run on cron triggers

## Key Patterns & Conventions

### Python Telegram Bot (`bot/`)

**File Organization**: Each feature has a dedicated handler module
- `handlers/orders.py`: Order placement with multi-stage conversation flow
- `handlers/wallet.py`: Balance management & payment link generation
- `handlers/onboarding.py`: User signup & initialization
- `handlers/general.py`: Profile, help, menu navigation
- `handlers/promo.py`: Promo codes & referral system
- `handlers/tickets.py`: Support tickets
- `handlers/promotional.py`: Broadcasts & announcements

**Conversation Flows**: Use `ConversationHandler` with numbered stages (e.g., `SELECT_SERVICE=0, ENTER_LINK=1`). Always include return values and `(ConversationHandler.END, -1)` for cancellation. Store intermediate data in `context.user_data`.

**Database Access**: 
- All Supabase calls via `supabase` client initialized in `database.py`
- Use `supabase.table(name).select().eq().execute()` pattern
- Cache FX rates in `database.py` with 5-minute TTL to avoid excessive queries
- Handle Supabase errors gracefully (e.g., `.maybeSingle()` for optional results)

**Key Functions**:
- `get_price(usd_amount, target_currency, include_spread=True)`: Converts prices with FX & markup
- `get_effective_markup(service)`: Hierarchical markup lookup (service → category → platform → provider)

**Async/Await**: All handler functions must be async. Use `await update.message.reply_text()`, `await context.bot.send_message()`.

### TypeScript Edge Functions (`supabase/functions/`)

**Structure**: Each function is a `deno` service. Key pattern:
```typescript
serve(async (req) => {
  if (req.method === 'OPTIONS') return cors_response
  try {
    const supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    // ... validation, DB calls, external API calls
    return new Response(JSON.stringify(response), { status, headers: corsHeaders })
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message }), { status: 500 })
  }
})
```

**Authentication**:
- Bearer token: Validate via `supabaseClient.auth.getUser(token)`
- Bot-internal key: Check `x-bot-key` header against `BOT_INTERNAL_KEY` env var (for bot→function calls)
- Always use `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS for system operations

**Idempotency**: Check `x-idempotency-key` header before critical operations (e.g., place_order) to prevent duplicate processing.

**Shared Utilities** (`_shared/utils.ts`): Common functions like `deductBalance`, `callProviderAPI`, `logAudit`.

**Critical Functions**:
- `place_order`: Validates service/user, calculates price, deducts balance, calls provider, creates order record, applies promo code
- `webhook_heleket`: Receives payment notifications, updates user balance, triggers order fulfillment
- `provider_action`: Calls SMM provider API (abstract for extensibility)

### Next.js Frontend (`src/`)

**Auth Pattern**: Use `@supabase/ssr` client from `lib/supabase/server.ts` for server components.
- `getAdminContext()` returns `{ user, email, role }` with role fetched from `admin_roles` table
- Admin roles: `'owner'`, `'manager'`, `'support'` (defined in `lib/auth-shared.ts` as `AdminRole` union type)
- RLS policies enforce access control at the DB layer

**Directory Structure**:
- `src/app/`: Page components and layouts (Next.js app router)
  - `admin/`: Admin-only pages (user list, order management, settings)
  - `miniapp/`: Telegram miniapp UI (isolated from main dashboard)
  - `api/`: API routes (mostly admin APIs)
- `src/features/`: Feature-based modules (auth, users, orders, services, etc.)
  - Each feature has components, hooks, types
- `src/lib/`: Shared utilities
  - `supabase/`: Client initialization (server & admin clients)
  - `api/`: API call wrappers with error handling
  - `shared/`: UI constants, formatters

**Styling**: TailwindCSS with custom theme in `tailwind.config.ts`. Dark mode support via `dark:` prefix. Radix UI for accessible components.

**Component Pattern**:
```tsx
'use client'; // If using hooks/interactivity
import { createClient } from '@/lib/supabase/server'

export default async function Component() {
  const supabase = createClient()
  const { data } = await supabase.from('table').select()
  return <div>...</div>
}
```

### Database Schema & Migrations

**Location**: `supabase/migrations/` (numbered chronologically)

**Key Tables**:
- `auth.users`: Supabase auth users
- `users`: BoostPilot user profiles (telegram_id, balance, currency, loyalty_tier, etc.)
- `orders`: Order records (user_id, service_id, status, proof_link, etc.)
- `services`: SMM services (name, price_usd, min_qty, max_qty, category_id, platform_id)
- `categories`, `platforms`, `providers`: Hierarchical service organization
- `promo_codes`, `promo_usages`: Discount system
- `admin_roles`: Admin user permissions
- `fx_rates`: Currency exchange rates with spread percentage
- `audit_logs`: Immutable activity log for compliance

**RLS Policies**:
- Users can view/update only their own data
- Admins with appropriate roles can manage all data
- Service role key (bot, edge functions) bypasses RLS for system operations
- Always check `auth.uid()` in policies

**Denormalization**: Services table includes nested `categories`, `platforms`, `providers` objects for read performance. Update triggers maintain consistency.

## Development Workflows

### Local Development

**Prerequisites**: Python 3.10+, Node.js 18+, Supabase CLI

**Bot**:
```bash
cd bot
pip install -r requirements.txt
cp .env.example .env  # Fill in credentials
python main.py
```
Uses `WEBHOOK_URL` or polling based on env config.

**Frontend**:
```bash
npm install
npm run dev  # http://localhost:3000
```

**Tests**:
```bash
# Python bot tests
cd bot && python -m pytest tests/

# Frontend tests
npm test
npm run test:ui  # Vitest UI
```

### Database Migrations

```bash
cd supabase
supabase migration new feature_name
# Edit migration file, then:
supabase db push
```

### Edge Functions

```bash
supabase functions deploy function_name
supabase functions logs function_name --limit 50
```

### Linting & Type Checking

```bash
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run build        # Includes prebuild: lint + typecheck
```

## Important Notes

### Common Gotchas

1. **RLS Policies**: Supabase auth context must match. Bot uses service role; frontend uses user session.
2. **Async/Await**: Python handlers MUST be async-compatible with `telegram.ext`.
3. **FX Rate Caching**: Bot caches FX rates for 5 minutes to avoid hammering the DB.
4. **Markup Hierarchy**: Always use `get_effective_markup()` to check service → category → platform → provider in order.
5. **Idempotency**: Edge functions should support idempotency keys for critical operations (create order, process payment).
6. **CORS**: Edge functions use permissive CORS headers. Tighten in production.

### Naming Conventions

- **Python**: `snake_case` for functions/variables, `PascalCase` for classes
- **TypeScript**: `camelCase` for functions/variables, `PascalCase` for types/classes, `SCREAMING_SNAKE_CASE` for constants
- **Database**: `snake_case` for tables/columns, timestamps always `created_at`, `updated_at`
- **Supabase Functions**: Lowercase with underscores (e.g., `place_order`, `sync_orders`)

### External Integrations

- **Heleket**: Payment provider API (mock in development, real in production)
- **SMM Providers**: Abstract interface via `provider_action` function. Extensible for multiple providers.
- **Telegram**: Via `python-telegram-bot` library. Uses both polling & webhooks.

## Testing Strategy

**Python Tests** (`bot/tests/`):
- Mock Supabase client and Telegram update objects
- Use `@pytest.mark.asyncio` for async handlers
- Pattern: Setup → Mock → Execute → Assert

Example from `test_general.py`:
```python
@pytest.mark.asyncio
async def test_profile_command():
    update = AsyncMock()
    context = MagicMock()
    with patch('handlers.general.supabase') as mock_supabase:
        mock_supabase.table().select().eq().execute.return_value = ...
        await profile_command(update, context)
        assert update.message.reply_text.called
```

**Frontend Tests** (`vitest`, `@testing-library/react`): Component snapshot & interaction tests. Run with `npm test`.

## Git & CI/CD

- Branch: `main` (default). Feature branches follow `feature/description` pattern.
- Pre-commit: ESLint, TypeScript type check
- No formal CI yet; manual testing before merges

---

**Last Updated**: 2026-01-12
