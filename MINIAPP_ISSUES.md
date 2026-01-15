# MiniApp Issues - Deep Dive Analysis

**Date:** January 15, 2026  
**Status:** To be fixed

## Critical Issues (🔴)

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

## Major Issues (🟡)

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
- `ordersRef.current = orders` is MISSING
- Line 726 uses `ordersRef.current.find()` with outdated data
- Can't detect duplicate orders properly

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

## Medium Issues (🟡)

### 16. Transactions Not Showing After Order Deduction
**File:** Multiple locations
**Impact:** User doesn't see wallet deduction in history
**Details:**
- Order creates local transaction but might not sync to display
- Transaction might not be appearing in transaction list
- Real-time subscription might not be triggering

---

### 17. Comments Service Field Validation Missing
**File:** `src/features/miniapp/components/tabs/NewOrderTab.tsx:145-171`
**Impact:** Comments form accepts no comments without error
**Details:**
- No validation that textarea has content
- Quantity calculation silently fails

---

### 18. Transactions Pagination State Not Preserved
**File:** `src/features/miniapp/components/MiniAppContent.tsx:248`
**Impact:** Page resets when switching tabs
**Details:**
- Switching between orders/transactions loses pagination position

---

### 19. Success Modal Never Resets
**File:** `src/features/miniapp/components/MiniAppContent.tsx:234`
**Impact:** Success modal shows indefinitely
**Details:**
- `lastOrder` set after order but never cleared
- User sees modal until navigation

---

## Priority Fix Order
1. **Critical (🔴)**: Issues 1-4 - Fix dependency arrays
2. **Major (🟡)**: Issues 5-15 - Fix logic bugs
3. **Transaction Issue**: Issue 16 - Fix wallet display
4. **Medium (🟡)**: Issues 17-19 - Polish

---

## Notes for Future
- Consider extracting real-time subscription logic into custom hook
- Add proper error boundaries for data fetching
- Implement proper optimistic update rollback
- Add unit tests for balance calculation
