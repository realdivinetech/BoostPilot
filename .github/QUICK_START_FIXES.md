# BoostPilot Quick Start: Issues & Fixes

**TL;DR**: 13 issues found. Start with Issues 4, 13, 10 (security), then Phase 2-4.

---

## IMMEDIATE ACTIONS (Next 1 hour)

### ✅ Issue 4: Remove Admin Client Fallback from Frontend
**File**: `src/app/admin/page.tsx` (lines 44-74)

**Current Problem**:
```typescript
// If first query fails, silently use admin client (service role!)
if ((usersRes.error || !usersRes.count) && role === 'owner') {
  const adminClient = createAdminClient();
  // Queries with service role bypass RLS
}
```

**Why Critical**: Bypasses RLS security entirely on any error

**Quick Fix**:
```typescript
// Remove the entire fallback block - either query succeeds with proper RLS or fails
const [usersRes, ordersRes, totalBalanceRes] = await Promise.all([
  supabase.from('users').select('id', { count: 'exact', head: true }),
  supabase.from('orders').select('id', { count: 'exact', head: true }),
  supabase.from('users').select('balance'),
]);

if (usersRes.error) {
  console.error('User query failed:', usersRes.error);
  throw usersRes.error; // Let error boundary handle
}

// Use data directly - no fallback
let usersCount = usersRes.count ?? 0;
let ordersCount = ordersRes.count ?? 0;
let totalUsersBalance = (totalBalanceRes.data || []).reduce(...);
```

**Test**: Try accessing `/admin` as non-admin user - should see Access Denied, not admin data

---

### ✅ Issue 13: Delete Exposed Service Role Key
**File**: `src/lib/supabase/admin.ts` - DELETE THIS FILE

**Current Problem**:
```typescript
// Frontend has direct access to service role key!
export function createAdminClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY! // Security risk
  return createClient(url, serviceRoleKey)
}
```

**Why Critical**: Service role key in frontend can be stolen from browser memory or compiled JS

**Quick Fix**:
1. Delete the file: `src/lib/supabase/admin.ts`
2. Remove all imports of `createAdminClient`:
   ```bash
   grep -r "createAdminClient" src/ --include="*.ts" --include="*.tsx"
   ```
3. Remove all usages in `src/app/admin/page.tsx` and `src/app/api/`
4. Frontend ONLY uses: `const supabase = createClient()` (anon key)

**Create Edge Function Instead**:
```typescript
// supabase/functions/admin-stats/index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

serve(async (req) => {
  // Verify bearer token and admin role
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response('Unauthorized', { status: 401 });
  }
  
  const token = authHeader.slice(7);
  
  // Use service role key (server-only)
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  
  // Verify admin access
  const { data: user } = await supabase.auth.getUser(token);
  const { data: admin } = await supabase
    .from('admin_roles')
    .select('role')
    .eq('email', user?.email)
    .single();
  
  if (!admin) {
    return new Response('Forbidden', { status: 403 });
  }
  
  // Now fetch stats with service role
  const stats = await supabase.from('users').select('*');
  return new Response(JSON.stringify(stats), { status: 200 });
});
```

**Test**: `SUPABASE_SERVICE_ROLE_KEY` should NOT appear in compiled frontend code

---

### ✅ Issue 10: Fix Webhook Signature Verification
**File**: `supabase/functions/webhook_heleket/index.ts` (lines 44-62)

**Current Problem**:
```typescript
// Accepts EITHER correct OR fallback signature - defeats security!
if (signature !== expectedSign) {
  const fallbackSign = await md5(fallbackJson + apiKey);
  if (signature !== fallbackSign) {
    throw new Error('Invalid signature');
  }
}
```

**Why Critical**: Could accept forged payment notifications

**Quick Fix**:
```typescript
const compactJson = JSON.stringify(payloadToSign).replace(/\//g, '\\/');
const b64Text = base64Encode(new TextEncoder().encode(compactJson));
const expectedSign = await md5(b64Text + apiKey);

if (signature.toLowerCase() !== expectedSign.toLowerCase()) {
  console.error('[Webhook] Signature mismatch!', {
    received: signature,
    expected: expectedSign,
    order: reference,
  });
  
  // REJECT - do not accept
  return new Response(JSON.stringify({ 
    success: false, 
    error: 'Invalid signature' 
  }), { status: 403, headers: corsHeaders });
}

// Signature is valid, proceed
```

**Test**: Send webhook with wrong signature - should return 403, NOT process payment

---

## NEXT ACTIONS (Next 2-3 hours)

### ✅ Issue 1: Fix RLS Recursion in admin_roles
**File**: Create new migration `20260112000000_fix_admin_rls_recursion.sql`

**Create Security Definer Function**:
```sql
-- Drop existing recursive policies
DROP POLICY IF EXISTS "Admins can manage users" ON public.users;
DROP POLICY IF EXISTS "Admins can manage orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can manage tickets" ON public.tickets;
-- ... drop all similar policies ...

-- Create helper function
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE email = auth.jwt() ->> 'email'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Create safe policies using the function
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL USING (is_admin());

CREATE POLICY "Admins can manage orders" ON public.orders
    FOR ALL USING (is_admin());

-- ... repeat for all tables ...
```

**Test**: Try to view admin dashboard - should NOT timeout

---

### ✅ Issue 9: Complete Auth Validation in place_order
**File**: `supabase/functions/place_order/index.ts` (lines 27-90)

**Add Proper Auth Handling**:
```typescript
let authenticatedUserId: string | null = null;

// Authenticate: Either bot key OR bearer token
if (req.headers.get('x-bot-key')) {
  // Bot key authentication
  const providedKey = req.headers.get('x-bot-key');
  const expectedKey = Deno.env.get('BOT_INTERNAL_KEY');
  
  if (!expectedKey) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Server not configured for bot access' 
    }), { status: 500, headers: corsHeaders });
  }
  
  if (providedKey !== expectedKey) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Invalid bot key' 
    }), { status: 401, headers: corsHeaders });
  }
  
  authenticatedUserId = body.user_id;
  if (!authenticatedUserId) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'user_id required for bot requests' 
    }), { status: 400, headers: corsHeaders });
  }
} else if (authHeader?.startsWith('Bearer ')) {
  // User token authentication
  const token = authHeader.slice(7);
  const { data, error } = await supabaseClient.auth.getUser(token);
  
  if (error || !data.user?.id) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Invalid token' 
    }), { status: 401, headers: corsHeaders });
  }
  
  authenticatedUserId = data.user.id;
  
  // Verify user isn't placing order for someone else
  if (authenticatedUserId !== body.user_id) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Cannot place order for another user' 
    }), { status: 403, headers: corsHeaders });
  }
} else {
  return new Response(JSON.stringify({ 
      success: false, 
      error: 'Missing authentication' 
    }), { status: 401, headers: corsHeaders });
}
```

---

### ✅ Issue 11: Fix Idempotency Key Handling
**File**: `supabase/functions/place_order/index.ts` (lines 59-90)

**Proper Idempotency Implementation**:
```typescript
// LOOKUP - use maybeSingle(), not single()
if (idempotencyKey) {
  const { data: cached, error: lookupError } = await supabaseClient
    .from('idempotency_keys')
    .select('response_body, status_code')
    .eq('key', idempotencyKey)
    .maybeSingle(); // Doesn't throw if 0 rows
  
  if (!lookupError && cached) {
    console.log('Returning cached response for idempotency key');
    return new Response(JSON.stringify(cached.response_body), {
      status: cached.status_code || 200,
      headers: corsHeaders
    });
  }
}

// ... CREATE ORDER ...

// STORE - after successful order creation
if (idempotencyKey && orderCreated) {
  await supabaseClient
    .from('idempotency_keys')
    .insert({
      key: idempotencyKey,
      response_body: { success: true, order_id: orderCreated.id },
      status_code: 200,
      expires_at: new Date(Date.now() + 86400000) // 24 hours
    })
    .then(() => console.log('Idempotency key stored'))
    .catch(err => console.error('Failed to store idempotency key:', err));
}
```

---

## Verification Steps

After each fix, run:

```bash
# 1. No compile errors
npm run typecheck
npm run build

# 2. Bot works
cd bot && python -m pytest tests/

# 3. Frontend works
npm test

# 4. Try admin access
# - Login with non-admin: should see "Access Denied"
# - Login with admin: should see dashboard with data

# 5. Check logs
supabase functions logs webhook_heleket --limit 50
supabase functions logs place_order --limit 50
```

---

## Files to Update Now

1. `src/app/admin/page.tsx` - Remove admin client fallback
2. Delete `src/lib/supabase/admin.ts`
3. `supabase/functions/place_order/index.ts` - Fix auth and idempotency
4. `supabase/functions/webhook_heleket/index.ts` - Remove fallback signature
5. Create migration `20260112000000_fix_admin_rls_recursion.sql`
6. Create function `supabase/functions/admin-stats/index.ts` (or similar for admin queries)

---

## Questions?

If anything is unclear, ask and I'll provide the complete fixed code for each file.

