# Additional Issues Found - Miniapp, Admin Panel, and Bot Audit

**Audit Date**: January 12, 2026  
**Focus Areas**: Miniapp, Admin Panel, Bot  
**Severity**: CRITICAL to MEDIUM

---

## 🔴 CRITICAL ISSUES DISCOVERED

### Issue #14: createAdminClient() Still Used in Miniapp & Admin APIs (SECURITY CRITICAL)
**Severity**: 🔴 CRITICAL  
**Files Affected**:
- `src/app/api/miniapp/init/route.ts` (Line 17)
- `src/app/api/miniapp/user/route.ts` (Line 13)
- `src/app/api/miniapp/tickets/route.ts` (Line 49)
- `src/app/api/miniapp/tickets/[id]/messages/route.ts` (Line 18)
- `src/app/api/miniapp/payments/create/route.ts` (Line 34)
- `src/app/api/miniapp/payments/transactions/route.ts` (Missing proper check)

**Problem**: Miniapp API routes are using `createAdminClient()` which bypasses RLS policies. This means ALL users can see all data regardless of their actual permissions.

**Impact**:
- Users can see other users' orders
- Users can access other users' transactions
- Users can see other users' tickets
- Complete data isolation bypass for miniapp

**Fix Required**: Replace `createAdminClient()` with regular `createClient()` and rely on RLS policies for filtering.

---

### Issue #15: Telegram Verification Bypass in Development (CRITICAL)
**Severity**: 🔴 CRITICAL  
**File**: `src/lib/telegram.ts` (Lines 11-30)

**Problem**:
```typescript
if (process.env.NODE_ENV === 'development') {
    if (!initData || initData === 'debug' || !botToken) {
      console.log('MiniApp: Using debug user in development (bypass)');
      return {
        id: 12345678,
        first_name: 'Debug',
        last_name: 'User',
        username: 'debug_user',
        language_code: 'en'
      };
    }
  }
```

**Impact**:
- If `NODE_ENV=development`, ANY request without telegram verification is accepted
- Returns hardcoded user ID 12345678 for all unverified requests
- If production is accidentally set to `development`, authentication is completely bypassed

**Fix Required**: 
- Remove development bypass OR
- Add strict check that prevents bypass when initData is missing
- Log all bypass attempts
- Never use hardcoded user IDs

---

### Issue #16: Admin Pages Still Using createAdminClient() Fallback (MEDIUM-HIGH)
**Severity**: 🟠 MEDIUM-HIGH  
**Files**: Multiple admin pages still use fallback pattern

Files affected (20+ locations):
- `src/app/admin/users/page.tsx` (Lines 36, 79, 99)
- `src/app/admin/services/page.tsx` 
- `src/app/admin/orders/page.tsx`
- `src/app/admin/promotions/page.tsx`
- `src/app/admin/deposits/page.tsx`
- `src/app/admin/fx/page.tsx`
- `src/app/admin/tickets/page.tsx`
- `src/app/admin/providers/page.tsx`
- `src/app/admin/roles/page.tsx`
- `src/features/media/actions.ts`
- `src/lib/api/auth.ts`

**Problem**:
```typescript
if ((error || !data || data.length === 0) && role === 'owner') {
  const { data: adminData } = await createAdminClient().from('table').select('*');
  data = adminData;
}
```

Admin pages STILL have fallback logic using `createAdminClient()` when regular queries fail.

**Impact**:
- If RLS policies are too strict, fallback silently uses service role key
- Defeats purpose of RLS migration
- Security boundary can be bypassed if role validation has any issues

**Fix Required**: Remove ALL fallback uses of `createAdminClient()`. Let queries fail properly and show error to user instead.

---

### Issue #17: Miniapp Real-Time Subscriptions Not Filtering by User (HIGH)
**Severity**: 🟠 HIGH  
**File**: `src/features/miniapp/components/MiniAppContent.tsx`

**Problem**: Real-time subscriptions may not be properly filtering data by user:
```typescript
// Global announcements - OK
const announcementsChannel = supabase
  .channel('global-announcements')
  .on('postgres_changes', {...}, handler)
  
// Orders - check if user_id filter is present
const ordersChannel = supabase
  .channel(`orders-user-${user.id}`)
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'orders',
    filter: `user_id=eq.${user.id}`  // ✓ Correct
  }, handler)
```

**Impact**: If filter is missing, user may receive real-time updates for ALL users' data

**Fix Required**: Verify all real-time subscriptions have proper user_id filtering

---

## 🟠 HIGH PRIORITY ISSUES

### Issue #18: Bot Handler Error Handling Incomplete
**Severity**: 🟠 HIGH  
**Files**: `bot/handlers/*.py`

**Problem**: Many handler functions are NOT wrapped with `@handler_error_wrapper`:
- `menu_callback_handler()` - No decorator
- `currency_menu()` - No decorator
- `set_currency_callback()` - No decorator
- Conversation stage handlers in orders.py, wallet.py, promo.py - No decorators

**Impact**: If these handlers crash, user is left in hanging state, conversation never ends properly

**Fix Required**: Add `@handler_error_wrapper` decorator to ALL async handler functions

---

### Issue #19: `.single()` Usage in Bot Without Error Handling
**Severity**: 🟠 HIGH  
**Files**: 
- `bot/handlers/wallet.py` (Line 211)
- `bot/handlers/general.py` (Line 42)
- `bot/handlers/tickets.py` (Line 223)

**Problem**:
```python
user_res = supabase.table("users").select("currency, id").eq("telegram_id", user.id).single().execute()
if not user_res.data:  # This won't catch the error!
```

`.single()` throws exception if 0 or 2+ rows returned. This will crash the handler.

**Fix Required**: Change `.single()` to `.maybeSingle()` or add try-catch

---

### Issue #20: Missing Error Boundary in Miniapp
**Severity**: 🟠 HIGH  
**File**: `src/app/miniapp/page.tsx`

**Problem**: Miniapp is dynamic-imported but no error boundary wraps it:
```typescript
const MiniAppContent = dynamic(() => import('@/features/miniapp/components/MiniAppContent'), {
  ssr: false,
  loading: () => <LoadingScreen />
  // NO ERROR FALLBACK!
});
```

**Impact**: If MiniAppContent crashes, user sees blank screen with no error message

**Fix Required**: Add `ssr: false` option with error fallback UI

---

### Issue #21: Missing User Registration Check in Many Bot Handlers
**Severity**: 🟠 HIGH  
**Files**: `bot/handlers/tickets.py`, `bot/handlers/wallet.py`, `bot/handlers/orders.py`

**Problem**: Handlers call `.single().execute()` without checking if user is registered:
```python
user_res = supabase.table("users").select("id").eq("telegram_id", user.id).single().execute()
# If user not found, this throws exception!
```

**Fix Required**: All handlers should use `require_user_registered()` middleware from error_handler.py

---

## 🟡 MEDIUM PRIORITY ISSUES

### Issue #22: Admin User Role Lookup Uses Deprecated admin_roles Direct Query
**Severity**: 🟡 MEDIUM  
**Files**:
- `src/app/api/miniapp/init/route.ts` (Line 42 - adminRoleRes)
- `src/app/api/miniapp/user/route.ts` (Lines 21-27)

**Problem**: After our SECURITY DEFINER functions migration, some code still queries admin_roles table directly instead of using the `is_admin()` function.

**Impact**: Minor - still works, but inconsistent pattern. Should use SECURITY DEFINER function instead.

**Fix Required**: Create Edge Function wrapper for admin role checks

---

### Issue #23: Development Mode Admin Client Initialization
**Severity**: 🟡 MEDIUM  
**File**: `src/lib/supabase/admin.ts`

**Problem**: File exists and is still imported. Should be deleted after all references migrated.

**Status**: 20+ references remain (documented in previous audit)

---

### Issue #24: Miniapp Data Merging Logic Complex & Error-Prone
**Severity**: 🟡 MEDIUM  
**File**: `src/features/miniapp/components/MiniAppContent.tsx` (Lines 640-700)

**Problem**: Order merging logic attempts to handle real-time updates but is complex:
```typescript
// Merge orders to avoid losing real-time updates
const initialOrders = data.orders || [];
setOrders(prev => {
  const orderMap = new Map(prev.map(o => [o.id, o]));
  initialOrders.forEach((o: Order) => {
    if (!orderMap.has(o.id)) {
      orderMap.set(o.id, o);
    } else {
      // Merge if existing (keep real-time updates if they are newer/more detailed)
      orderMap.set(o.id, { ...o, ...orderMap.get(o.id) });
    }
  });
  return Array.from(orderMap.values())
    .sort((a, b) => ...);
});
```

**Risk**: Merging logic may lose data if both fetched and real-time updates arrive simultaneously

**Recommendation**: Simpler approach: Always trust initial fetch, let real-time updates overwrite

---

### Issue #25: Bot Webhook User Sync Not Checking Errors
**Severity**: 🟡 MEDIUM  
**File**: `bot/main.py` (Lines 108-150)

**Problem**: User sync in webhook handler doesn't validate results:
```python
@app.post("/webhook")
async def webhook(request: Request):
    data = await request.json()
    # ... sync user to Supabase ...
    # NO ERROR HANDLING!
```

---

### Issue #26: Missing Toast/Notification System for Miniapp Errors
**Severity**: 🟡 MEDIUM  
**File**: `src/features/miniapp/components/MiniAppContent.tsx`

**Problem**: Uses `alert()` for error messages which is poor UX. Telegram WebApp has better notification system:
```typescript
// Current (bad):
alert(data.error || 'Invalid promo code');

// Should use:
WebApp?.showAlert(data.error || 'Invalid promo code');
// OR custom toast component
```

---

## ⚠️ SUMMARY TABLE

| # | Issue | File(s) | Severity | Type | Deadline |
|----|-------|---------|----------|------|----------|
| 14 | createAdminClient in miniapp APIs | 6 API routes | 🔴 CRITICAL | Security | ASAP |
| 15 | Telegram verification bypass | lib/telegram.ts | 🔴 CRITICAL | Auth | ASAP |
| 16 | Admin fallback using createAdminClient | 20+ admin files | 🟠 HIGH | Security | This week |
| 17 | Real-time subscription filtering | MiniAppContent.tsx | 🟠 HIGH | Data Isolation | This week |
| 18 | Bot handlers missing decorators | bot/handlers | 🟠 HIGH | Error Handling | This week |
| 19 | .single() without error handling | bot handlers | 🟠 HIGH | Stability | This week |
| 20 | Missing error boundary in miniapp | miniapp/page.tsx | 🟠 HIGH | UX | This week |
| 21 | No user registration check in handlers | bot handlers | 🟠 HIGH | Stability | This week |
| 22 | Direct admin_roles query instead of function | API routes | 🟡 MEDIUM | Pattern | Soon |
| 23 | admin.ts file still exists | lib/supabase | 🟡 MEDIUM | Cleanup | Soon |
| 24 | Complex order merge logic | MiniAppContent | 🟡 MEDIUM | Maintenance | Soon |
| 25 | No webhook error handling | bot/main.py | 🟡 MEDIUM | Stability | Soon |
| 26 | Using alert() instead of toast | MiniAppContent | 🟡 MEDIUM | UX | Soon |

---

## 🎯 IMMEDIATE ACTION ITEMS (DO FIRST)

1. **CRITICAL FIX #1 - Miniapp API Admin Client Removal** (30 min)
   - Replace `createAdminClient()` with `createClient()` in all 6 miniapp API routes
   - Files: `src/app/api/miniapp/**/*.ts`

2. **CRITICAL FIX #2 - Telegram Verification Bypass Removal** (15 min)
   - Remove development mode bypass from `src/lib/telegram.ts`
   - Ensure BOT_TOKEN is validated before any bypass logic

3. **HIGH PRIORITY FIX #1 - Remove Admin Fallbacks** (1 hour)
   - Remove all `if (error && role === 'owner') createAdminClient()` fallback logic
   - Files: 20+ admin pages

4. **HIGH PRIORITY FIX #2 - Complete Bot Handler Decorators** (30 min)
   - Add `@handler_error_wrapper` to: menu_callback_handler, currency_menu, set_currency_callback
   - Add decorators to all conversation stage handlers

5. **HIGH PRIORITY FIX #3 - Replace .single() with .maybeSingle()** (20 min)
   - Bot handlers: wallet.py, general.py, tickets.py

---

## ESTIMATED FIX TIME

- **CRITICAL Issues**: 45 minutes total
- **HIGH Priority Issues**: 1.5 hours total
- **MEDIUM Priority Issues**: 1 hour total

**Total: ~3 hours for all critical/high priority fixes**

