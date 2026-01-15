# MiniApp Issues - Deep Dive Analysis

**Date:** January 15, 2026  
**Last Updated:** January 15, 2026
**Status:** Partially Fixed

## ✅ FIXED Issues

### Support Tab Only Showing Skeleton
**File:** `src/features/miniapp/components/MiniAppContent.tsx:2481`
**Fixed:** ✅ YES
**Details:**
- **Problem**: Support page showed skeleton indefinitely, never showing actual tickets or create ticket form
- **Root Cause**: Loading prop logic was wrong: `loadingStates.tickets || (tickets.length === 0 && !loadingStates.tickets)`
  - When tickets are empty after fetch: `false || (true && true) = true` → skeleton shows forever
  - Condition meant "show skeleton if loading OR if empty but not loading" which is illogical
- **Solution**: Changed to simple `loading={loadingStates.tickets}`
  - Shows skeleton only while tickets are being fetched
  - Shows empty state message when no tickets exist
  - Shows ticket list when tickets exist
- **Result**: Support tab now shows proper content regardless of ticket count

### Total Completed Orders Not Incrementing
**File:** `src/features/miniapp/components/MiniAppContent.tsx:690-727`
**Fixed:** ✅ YES
**Details:**
- **Problem**: When an order's status changed to 'completed' via real-time subscription, the `totalCompletedOrders` counter wasn't incrementing
- **Root Cause**: The code was reading `ordersRef.current` to get the old order status, but this ref was being updated via a separate useEffect. By the time the UPDATE event handler executed, the ref might have been stale or out of sync with the actual state transition.
- **Solution**: Moved the completion check logic INSIDE the `setOrders()` callback, where we have access to the current state (`prev`). This ensures we're comparing the actual old status with the new status synchronously.
- **Changes**:
  - Read old order from `prev` state directly inside `setOrders()` callback
  - Check completion status within the same function
  - Call `setTotalCompletedOrders()` immediately when transition is detected
  - Added debug logging: `Order ${id} completed, incrementing counter`

### Transaction History Not Showing Wallet Deduction  
**File:** `src/features/miniapp/components/MiniAppContent.tsx:375-394, 790-801, 1535`
**Fixed:** ✅ YES
**Details:**
- **Problem**: After placing an order, the deduction wasn't showing in wallet history
- **Root Cause**: Code was creating fake local transactions with `crypto.randomUUID()` that didn't match server transaction IDs
- **Solution**:
  - Removed fake transaction creation completely
  - Improved transaction merging in `fetchInitialData()` to properly merge with existing state
  - Enhanced real-time subscription to sort transactions by timestamp
  - Real transactions now come exclusively from server via real-time subscription or fetch

---

## Critical Issues (🔴) - TO FIX

### 1. fetchInitialData Missing Dependencies
**File:** `src/features/miniapp/components/MiniAppContent.tsx:342-430`
**Impact:** Stale closures on state setters; updates won't work properly
**Details:**
- Missing: `setUser`, `setServices`, `setOrders`, `setTransactions`, `setAnnouncements`, `setPromos`, `setDbPlatforms`, `setDbCategories`, `setFxRates`
- Dependency array only has: `[getWebApp, router]`
- Can cause stale state captures

---

### 2. fetchTabSpecificData Missing Dependencies
**File:** `src/features/miniapp/components/MiniAppContent.tsx:440`
**Impact:** Data sync issues, failed state updates
**Details:**
- Missing all state setters: `setFavorites`, `setTickets`, `setReferralStats`, `setGateways`, `setTransactions`, `setServices`, `setOrders`
- Closures will capture stale state

---

### 3. Circular Dependency Chain - fetchData
**File:** `src/features/miniapp/components/MiniAppContent.tsx:581-600`
**Impact:** Infinite loops or missing updates
**Details:**
- `fetchData` depends on `fetchInitialData` and `fetchTabSpecificData`
- useEffect calling it has: `[getWebApp, router, fetchData, user?.id]`
- Creates circular dependency chain

---

### 4. Real-time Subscription Memory Leak
**File:** `src/features/miniapp/components/MiniAppContent.tsx:611-1120`
**Impact:** Subscriptions capture stale state; new orders/balance won't sync
**Details:**
- Dependencies: `[user?.id, triggerHaptic, selectedTicket, fetchInitialData]`
- Missing state setters: `setOrders`, `setTransactions`, `setAnnouncements`, `setTickets`, `setUser`, `setDbPlatforms`, `setDbCategories`
- Missing: `supabase` dependency
- Causes orders/transactions to not update in real-time

---

## Major Issues (🟡) - TO FIX

### 5. Duplicate Real-time Updates Race Condition
**File:** `src/features/miniapp/components/MiniAppContent.tsx:653-730`
**Impact:** Duplicate orders, lost updates
**Details:**
- Real-time INSERT triggers `setOrders()`
- Then `fetchInitialData()` also calls `setOrders()`
- Both execute in unpredictable order
- Merge logic helps but doesn't fully prevent

---

### 6. Balance Sync Race - User Balance Not Guaranteed
**File:** `src/features/miniapp/components/MiniAppContent.tsx:1470-1490`
**Impact:** Incorrect balance display
**Details:**
- Optimistic balance update assumes deduction went through
- No rollback if server-side order fails
- Balance re-fetch might return different value

---

### 7. Order Quantity Calculation Bug for Comments Services
**File:** `src/features/miniapp/components/MiniAppContent.tsx:1403-1410`
**Impact:** 0-quantity orders placed
**Details:**
- If `selectedService.type` is undefined, qty becomes 0
- No validation on `orderFormData.details.comments` before `.split()`
- Comments service might use `quantity` field instead

---

### 8. canPlaceOrder vs handlePlaceOrder Spread Mismatch
**File:** `src/features/miniapp/components/MiniAppContent.tsx:2228-2265`
**Impact:** Button says "Can order" but placement fails
**Details:**
- `canPlaceOrder` doesn't include spread: `getPrice(estimatedCostUSD, 'USD', false)`
- `handlePlaceOrder` includes spread: `getPrice(estimatedCostUSD, 'USD', true)`
- Result: User sees they can order but fails on insufficient balance

---

### 9. FX Rate Fallback Returns Invalid Values
**File:** `src/features/miniapp/components/MiniAppContent.tsx:1958-1975`
**Impact:** False "insufficient balance" errors
**Details:**
- Fallback returns: `amount: amountInUSD * 999999`
- Used for balance validation - creates false positives
- Should throw error or return actual USD

---

### 10. Promo Validation Timeout Not Rolled Back
**File:** `src/features/miniapp/components/MiniAppContent.tsx:1353-1375`
**Impact:** Invalid promo applied to order
**Details:**
- 5s timeout aborts request
- User sees "validation took too long" but promo still applied
- Order placed with potentially invalid promo

---

### 11. ordersRef Not Updated Across Renders
**File:** `src/features/miniapp/components/MiniAppContent.tsx:256-290`
**Impact:** Stale ref data, duplicate orders not detected
**Details:**
- `ordersRef.current = orders` is present at line 297 ✓
- BUT in UPDATE event handler, we were reading from stale ref
- **FIXED** by moving completion check inside `setOrders()` callback

---

### 12. handleTabChange Missing Dependencies
**File:** `src/features/miniapp/components/MiniAppContent.tsx:1150-1164`
**Impact:** Stale closures when switching tabs
**Details:**
- Calls `fetchTabSpecificData(tab, true)` inside
- Missing state setter dependencies

---

### 13. Back Button Logic Missing Dependencies
**File:** `src/features/miniapp/components/MiniAppContent.tsx:1234-1288`
**Impact:** Navigation doesn't work correctly
**Details:**
- Missing: `setShowTicketModal`, `setShowAddFundsForm`, `setSelectedTicket`, `setSelectedService`, `setNavHistory`, `setActiveTab`
- Should be wrapped properly or added as deps

---

### 14. NewOrderTab Click Outside Not Preventing Dropdown Click
**File:** `src/features/miniapp/components/tabs/NewOrderTab.tsx:110-116`
**Impact:** Dropdown closes when user tries to click inside
**Details:**
- Listener fires on EVERY click
- Should check if click is inside dropdown before closing

---

### 15. Service Icon Version Using Timestamp
**File:** `src/features/miniapp/components/tabs/ServicesTab.tsx:234-244`
**Impact:** Image flashing on server updates
**Details:**
- `version={platform.updated_at || platform.created_at}` breaks memoization
- Image re-renders when timestamp changes

---

## Medium Issues (🟡) - TO FIX

### 16. Comments Service Field Validation Missing
**File:** `src/features/miniapp/components/tabs/NewOrderTab.tsx:145-171`
**Impact:** Comments form accepts no comments without error
**Details:**
- No validation that textarea has content
- Quantity calculation silently fails

---

### 17. Transactions Pagination State Not Preserved
**File:** `src/features/miniapp/components/MiniAppContent.tsx:248`
**Impact:** Page resets when switching tabs
**Details:**
- Switching between orders/transactions loses pagination position

---

### 18. Success Modal Never Resets
**File:** `src/features/miniapp/components/MiniAppContent.tsx:234`
**Impact:** Success modal shows indefinitely
**Details:**
- `lastOrder` set after order but never cleared
- User sees modal until navigation

---

## Priority Fix Order
1. ✅ **FIXED**: Total Completed Orders
2. ✅ **FIXED**: Transaction History
3. **Critical (🔴)**: Issues 1-4 - Fix dependency arrays
4. **Major (🟡)**: Issues 5-15 - Fix logic bugs
5. **Medium (🟡)**: Issues 16-18 - Polish

---

## Notes for Future
- Consider extracting real-time subscription logic into custom hook
- Add proper error boundaries for data fetching
- Implement proper optimistic update rollback
- Add unit tests for balance calculation
- Use proper state transitions instead of relying on refs
