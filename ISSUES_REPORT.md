# BoostPilot Codebase Issues Report

## Executive Summary
Analysis of the miniapp, bot, and admin panel reveals **14 critical and high-priority issues** affecting functionality, performance, and data consistency. The miniapp is the most affected component with complex state management and real-time synchronization issues.

---

## 🔴 CRITICAL ISSUES

### 1. **Miniapp: Multiple Real-Time Channel Subscriptions Not Cleaned Up**
**Severity**: CRITICAL | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 741-810)
**Problem**: 
- Real-time channels for announcements, services, platforms, and categories are subscribed to but **never unsubscribed**
- Multiple subscriptions accumulate on component remounts/rerenders
- Memory leaks and duplicate event listeners after navigation

**Impact**: 
- Memory bloat over time
- Duplicate real-time updates triggering multiple state updates
- App becomes sluggish after extended use

**Fix Required**:
```tsx
useEffect(() => {
  const channels = [announcementChannel, servicesChannel, platformsChannel, categoriesChannel];
  
  return () => {
    channels.forEach(ch => supabase.removeChannel(ch));
  };
}, []);
```

---

### 2. **Miniapp: Race Condition in Order Placement**
**Severity**: CRITICAL | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 1200-1310)
**Problem**:
- `handlePlaceOrder` calls backend API but **doesn't validate idempotency key**
- If user clicks "Place Order" twice quickly, two identical orders can be placed
- No client-side debouncing or request deduplication

**Impact**:
- User can accidentally double-charge themselves
- Duplicate orders with same parameters hitting the edge function
- Idempotency table in Supabase exists but client never uses it

**Fix Required**:
```tsx
const [isOrdering, setIsOrdering] = useState(false);

const handlePlaceOrder = async () => {
  if (isOrdering) return; // Add early return
  
  const idempotencyKey = crypto.randomUUID();
  // Include idempotencyKey in API request
};
```

---

### 3. **Miniapp: Unhandled Promise Rejection in Real-Time Event Processing**
**Severity**: CRITICAL | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 723-810)
**Problem**:
- Real-time event handlers have no error boundaries
- `payload.new` and `payload.old` accessed without null checks
- Type casting to `Service` and `Announcement` without validation
- If malformed data arrives, entire app state becomes corrupted

**Impact**:
- App crashes silently if invalid data in real-time events
- Data inconsistency without user knowing
- No error recovery mechanism

**Fix Required**:
```tsx
(payload) => {
  try {
    if (!payload?.new && !payload?.old) return; // Add validation
    const newAnn = payload.new as Announcement;
    if (!newAnn?.id) return; // Validate critical fields
    // ... rest of logic
  } catch (e) {
    console.error('Real-time event error:', e);
    // Fallback to full refetch
    fetchData(true);
  }
}
```

---

## 🟠 HIGH PRIORITY ISSUES

### 4. **Miniapp: Health Status Logic Is Contradictory**
**Severity**: HIGH | **File**: `src/features/miniapp/utils/index.ts` (lines 54-75)
**Problem**:
- `getDisplayHealth()` has illogical mapping:
  - If status is OLD and POOR → returns GREEN "READY" 
  - If status is OLD and FAIR → returns GREEN "GOOD"
  - Status from 12 hours ago doesn't indicate "READY"
- Health metrics are ignored when status is "old"

**Impact**:
- Users see incorrect service health indicators
- May place orders on failing services showing as "READY"

**Fix Required**:
```tsx
export const getDisplayHealth = (service: Service | null | undefined) => {
  if (!service) return { label: 'UNKNOWN', color: 'gray' };
  
  const status = service.health_status?.toUpperCase() || 'UNKNOWN';
  const isOld = !service.health_metrics?.last_updated || 
    (Date.now() - new Date(service.health_metrics.last_updated).getTime()) > 12 * 60 * 60 * 1000;
  
  // Don't override real status with assumptions about old data
  if (isOld) return { label: 'STALE', color: 'gray' }; // Show data is old
  
  return {
    label: status === 'GOOD' ? 'GOOD' : status === 'FAIR' ? 'FAIR' : 'POOR',
    color: status === 'GOOD' ? 'green' : status === 'FAIR' ? 'amber' : 'red'
  };
};
```

---

### 5. **Miniapp: No Error Handling for API Failures in Multiple Endpoints**
**Severity**: HIGH | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 400-500)
**Problem**:
- Tab-specific data fetching doesn't handle partial failures:
  - If `/api/miniapp/orders` fails, the entire order tab becomes blank
  - Loading states set but never reset on error
  - No user feedback when API call fails

**Example** (line 480):
```tsx
const responses = await Promise.all(
  currentEndpoints.map(url => fetch(`${url}?t=${timestamp}`, { headers }))
);
// No error handling - if any request fails, app state breaks
```

**Impact**:
- User sees blank screen on network error
- No retry mechanism
- Can't distinguish between "no data" and "fetch failed"

**Fix Required**:
```tsx
const responses = await Promise.all(
  currentEndpoints.map(async url => {
    try {
      const res = await fetch(`${url}?t=${timestamp}`, { headers });
      return { ok: res.ok, status: res.status, data: res.ok ? await res.json() : null };
    } catch (e) {
      console.error(`Failed to fetch ${url}:`, e);
      return { ok: false, status: 0, data: null, error: e };
    }
  })
);

// Validate responses before using
responses.forEach((res, i) => {
  if (!res.ok) {
    setValidationError(`Failed to load ${currentEndpoints[i]}`);
  }
});
```

---

### 6. **Miniapp: Service Data Merging Logic Loses Fields**
**Severity**: HIGH | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 472-495)
**Problem**:
- When merging fetched service data with existing state:
  ```tsx
  svcMap.set(s.id, { 
    ...existing, 
    ...s,
    health_status: s.health_status || existing.health_status,
  });
  ```
- This logic only preserves `health_status`, but loses other custom fields
- If API returns partial data, important fields (like `markup_pct`, `has_refill`) get overwritten with undefined

**Impact**:
- Service features disappear after refresh
- Order form loses refill/cancel capabilities
- Markup calculations break

**Fix Required**:
```tsx
const merged = {
  ...existing,
  ...s,
  // Explicit field preservation
  markup_pct: s.markup_pct ?? existing.markup_pct,
  has_refill: s.has_refill !== undefined ? s.has_refill : existing.has_refill,
  has_cancel: s.has_cancel !== undefined ? s.has_cancel : existing.has_cancel,
  health_metrics: s.health_metrics || existing.health_metrics
};
svcMap.set(s.id, merged);
```

---

### 7. **Miniapp: FX Rate Conversion Calculation Mismatch**
**Severity**: HIGH | **File**: `src/features/miniapp/utils/index.ts` (lines 12-29) & `bot/database.py` (lines 31-48)
**Problem**:
- **Miniapp** uses `getPrice()` which applies markup hierarchically
- **Bot** uses `get_price()` which has slightly different spread calculation
- FX rate spread is applied inconsistently:
  - Miniapp: `rate * (1 + spread_pct/100)`
  - Bot: Same, but precision differs in float handling

**Impact**:
- User sees one price in miniapp, different charge in history
- Off-by-one-cent errors accumulate across orders
- Trust issues with transparent pricing

**Fix Required**:
- Create shared constant: `FX_RATE_SPREAD_PRECISION = 4` 
- Use `decimal.Decimal` in Python, enforce same rounding in TypeScript
- Add unit tests comparing both implementations

---

### 8. **Bot: Order Placement Doesn't Validate BOT_INTERNAL_KEY Properly**
**Severity**: HIGH | **File**: `bot/handlers/orders.py` (lines 1-50, key validation missing)
**Problem**:
- Bot creates orders but doesn't always send proper `BOT_INTERNAL_KEY` header to edge function
- Config validates BOT_INTERNAL_KEY length but handler doesn't use it
- Edge function may reject requests silently

**Impact**:
- Order placement fails with no clear error message to user
- Bot shows "Order placed" but Supabase edge function rejects it

**Fix Required**:
```python
# In handler, before calling edge function
if not BOT_INTERNAL_KEY or len(BOT_INTERNAL_KEY) < 32:
    await safe_reply(update, "System configuration error. Contact support.")
    return

headers = {
    "Authorization": f"Bearer {BOT_INTERNAL_KEY}",
    "Content-Type": "application/json"
}
```

---

### 9. **Miniapp: Promo Code Validation Has No Timeout**
**Severity**: HIGH | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 1165-1200)
**Problem**:
- `handleApplyPromo()` makes API call but never sets a timeout
- If `/api/miniapp/promo/validate` hangs, user is stuck in loading state forever
- No cancel mechanism if validation takes too long

**Impact**:
- User appears to be frozen in UI
- Can't cancel or retry
- Promo form unusable on slow connections

**Fix Required**:
```tsx
const validatePromo = async (code: string) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout
  
  try {
    const res = await fetch('/api/miniapp/promo/validate', {
      signal: controller.signal,
      // ... rest of config
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      alert('Validation took too long. Please try again.');
    }
  } finally {
    clearTimeout(timeoutId);
  }
};
```

---

### 10. **Admin Panel: Missing Role-Based Permission for Gateway Updates**
**Severity**: HIGH | **File**: `src/features/admin/actions.ts` (lines 7-28)
**Problem**:
- `updateGatewaysConfig()` checks `canAccess(role, 'gateways')` but this permission key may not exist in database
- If permission check fails, admin gets cryptic "Unauthorized" without logging
- No audit trail of who changed gateway config

**Impact**:
- Admins can't update payment gateways if role not in DB
- No visibility into when critical payment configs change

**Fix Required**:
```ts
export async function updateGatewaysConfig(config: any) {
  const { user, role } = await getAdminContext();
  
  if (!user) throw new Error('Not authenticated');
  if (role !== 'owner' && role !== 'admin') {
    console.error(`[AUDIT] Unauthorized gateway config update attempt by ${user.email}`);
    throw new Error('Only owners and admins can update gateway configuration');
  }
  
  // Log the change
  const admin = createAdminClient();
  await admin.from('audit_logs').insert({
    admin_email: user.email,
    action: 'update_gateways',
    changes: JSON.stringify(config),
    timestamp: new Date()
  });
  
  // ... rest of update logic
};
```

---

## 🟡 MEDIUM PRIORITY ISSUES

### 11. **Miniapp: Currency Change Not Atomic**
**Severity**: MEDIUM | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 1334-1362)
**Problem**:
- User updates currency via API
- Component immediately updates state (`setUser(prev => {...})`)
- But FX rate might not be refreshed yet
- Price calculations use stale FX rate for next 500ms

**Impact**:
- After currency change, order prices incorrect for a moment
- Visual flicker in displayed prices
- User may place order at wrong rate

**Fix Required**:
```tsx
const handleCurrencyChange = async (currency: string) => {
  // Don't update state immediately
  try {
    // Fetch new FX rates first
    const fxRes = await fetch('/api/miniapp/fx-rates', { headers });
    const fxData = await fxRes.json();
    
    // Update DB
    const res = await fetch('/api/miniapp/user/currency', { /* ... */ });
    
    // Update state atomically
    setFxRates(fxData.rates);
    setUser(data.user);
  }
};
```

---

### 12. **Miniapp: No Loading State for Refill/Cancel Actions**
**Severity**: MEDIUM | **File**: `src/features/miniapp/components/MiniAppContent.tsx` (lines 1376-1408)
**Problem**:
- `handleOrderAction()` updates local state immediately before API response
- If API fails, user sees wrong status for the order
- No rollback mechanism if request fails

**Impact**:
- Optimistic update can mislead user if server rejects action
- No visual feedback that action is in progress

**Fix Required**:
```tsx
const [actionsInProgress, setActionsInProgress] = useState<Set<string>>(new Set());

const handleOrderAction = async (orderId: string, action: string) => {
  setActionsInProgress(prev => new Set([...prev, orderId]));
  
  try {
    const res = await fetch(`/api/miniapp/orders/${orderId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action })
    });
    
    if (!res.ok) {
      // Don't update local state if API fails
      const err = await res.json();
      throw new Error(err.message);
    }
    
    // Only update after success
    const result = await res.json();
    setOrders(prev => prev.map(o => 
      o.id === orderId ? { ...o, ...result } : o
    ));
  } catch (error) {
    alert(error.message);
  } finally {
    setActionsInProgress(prev => {
      const newSet = new Set(prev);
      newSet.delete(orderId);
      return newSet;
    });
  }
};
```

---

### 13. **Bot: Conversation Handler States Not Reset on Error**
**Severity**: MEDIUM | **File**: `bot/handlers/orders.py` (lines 1-50)
**Problem**:
- If user encounters error mid-order (e.g., network timeout), conversation state isn't reset
- User is stuck in a state expecting input they can't provide
- No `ConversationHandler` end condition on error

**Impact**:
- User must manually send `/start` or `/cancel` to escape
- Poor UX for network-sensitive operations

**Fix Required**:
```python
@handler_error_wrapper
async def handle_error_in_conversation(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Safely exit conversation on any error"""
    await safe_reply(update, "An error occurred. Returning to main menu.")
    # Clear conversation state
    return ConversationHandler.END
```

---

### 14. **Admin Panel: No Pagination on Large Data Sets**
**Severity**: MEDIUM | **File**: `src/features/miniapp/components/tabs/OrdersTab.tsx` (lines 48-60)
**Problem**:
- OrdersTab fetches all transactions without limit
- `pageSize` is set to 50 but API doesn't respect this
- If user has 10,000+ orders, entire list loads at once

**Impact**:
- Page becomes slow with large order history
- Mobile experience degrades significantly
- Memory consumption grows linearly with orders

**Fix Required**:
- Add `LIMIT` and `OFFSET` to Supabase query
- Implement infinite scroll or explicit pagination buttons
- Show loading state while fetching next page

---

## 📋 SUMMARY TABLE

| Issue | Component | Severity | Type | Impact |
|-------|-----------|----------|------|--------|
| Real-time subscriptions not cleaned | Miniapp | CRITICAL | Memory Leak | App sluggishness, crashes after 30min+ use |
| Order double-placement race condition | Miniapp | CRITICAL | Data Integrity | Double charging users |
| Unhandled promise rejections | Miniapp | CRITICAL | Stability | Silent crashes, data corruption |
| Health status logic broken | Miniapp | HIGH | UX/Logic | Wrong service indicators |
| No API error handling | Miniapp | HIGH | Reliability | Blank screens on failures |
| Service data merge loses fields | Miniapp | HIGH | Data Loss | Lost features after refresh |
| FX rate conversion mismatch | Miniapp/Bot | HIGH | Accuracy | Price discrepancies |
| BOT_INTERNAL_KEY validation missing | Bot | HIGH | Security | Order placement failures |
| Promo validation no timeout | Miniapp | HIGH | UX | Frozen UI on hangs |
| Missing gateway permission logging | Admin | HIGH | Auditing | No change tracking |
| Currency change not atomic | Miniapp | MEDIUM | UX | Price flicker, wrong calculations |
| No loading state for actions | Miniapp | MEDIUM | UX | Misleading status updates |
| Conversation state not reset on error | Bot | MEDIUM | UX | User stuck in state |
| No pagination on large datasets | Admin | MEDIUM | Performance | Slow with many orders |

---

## 🔧 RECOMMENDED FIX PRIORITY

**Phase 1 (Critical - Fix Today)**:
1. Real-time subscription cleanup (prevents memory leak)
2. Order double-placement prevention (prevents duplicate charges)
3. Promise rejection error boundaries (prevents crashes)

**Phase 2 (High - Fix This Week)**:
4. API error handling (prevents blank screens)
5. FX rate consistency (ensures accurate pricing)
6. BOT_INTERNAL_KEY validation (ensures order placement works)

**Phase 3 (Medium - Fix Next Sprint)**:
- Health status logic
- Promo validation timeout
- Gateway permission logging
- Loading states for actions
- Pagination for large datasets

---

## 📝 Notes for Development

- Run miniapp with Chrome DevTools open to monitor memory usage (check for growing heap)
- Test order placement with rapid clicks to verify idempotency
- Test all API endpoints with network throttling enabled
- Add error boundaries around all real-time event handlers
- Implement comprehensive error logging to track which endpoints fail most
