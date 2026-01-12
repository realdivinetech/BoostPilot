# BoostPilot Application Audit & Fix Guide

**Date**: 2026-01-12  
**Status**: Comprehensive Audit Complete  
**Priority**: Critical Issues Found & Documented

---

## Executive Summary

Your BoostPilot application has **solid foundational architecture** but contains several **critical issues** that need immediate attention before production deployment:

1. **RLS Policy Cascading Recursion** - Admin roles queries have infinite recursion issues
2. **Mixed Auth Contexts** - Inconsistent Supabase client usage (server vs admin vs service role)
3. **Admin Panel RLS Fallback Logic** - Using admin client only on errors instead of primary auth
4. **Telegram Webhook Configuration** - WEBHOOK_URL warning in logs indicates misconfiguration
5. **Edge Function Auth Mismatch** - Bot key vs Bearer token logic could fail in edge cases
6. **Missing Idempotency Handling** - Not all critical operations check idempotency keys
7. **Database Query Patterns** - Some RLS checks may bypass intended security

---

## Issue Breakdown by Layer

### 🔴 CRITICAL: Database Layer (RLS & Security)

#### Issue 1: Admin Roles RLS Infinite Recursion
**Severity**: CRITICAL  
**Location**: `supabase/migrations/20251231000001_complete_admin_rls.sql` (lines 11-45)  
**Problem**:
```sql
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.admin_roles
            WHERE email = auth.jwt() ->> 'email'
        )
    );
```
When admin queries `admin_roles` table itself, this policy causes **infinite recursion** if RLS is enabled on `admin_roles`.

**Fix**:
```sql
-- Use SECURITY DEFINER function to bypass RLS for admin checks
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE email = auth.jwt() ->> 'email'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Then use in policies:
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL USING (public.is_admin());
```

**Action Items**:
- [ ] Create `is_admin()` security definer function
- [ ] Create similar `is_owner()`, `is_manager()`, `is_support()` functions for role-specific checks
- [ ] Replace all `EXISTS (SELECT... FROM public.admin_roles...)` with function calls
- [ ] Ensure `admin_roles` table itself has minimal RLS to prevent recursion
- [ ] Test admin queries don't timeout (indication of recursion)

---

#### Issue 2: Inconsistent Auth Context in RLS Policies
**Severity**: HIGH  
**Location**: Multiple migrations and active policies  
**Problem**: RLS checks mix `auth.uid()` (for regular users) with `auth.jwt() ->> 'email'` (for admins):
- Regular users: `auth.uid() = id` works because user ID is in `auth.users.id`
- Admins: Checking `auth.jwt() ->> 'email'` assumes JWT contains email (may not exist)
- Bot operations bypass RLS entirely with service role (no `auth.uid()` context)

**Fix**:
- For bot operations (service role), ensure policies allow service_role explicitly:
```sql
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Users can view their own profile
CREATE POLICY "Users view own" ON public.users
    FOR SELECT USING (auth.uid() = id);

-- Service role (bot/edge functions) bypass RLS entirely - no policy needed

-- Admins with email in admin_roles can view all
CREATE POLICY "Admins view all" ON public.users
    FOR SELECT USING (public.is_admin());
```

**Action Items**:
- [ ] Audit all policies mixing `auth.uid()` and `auth.jwt() ->> 'email'`
- [ ] Ensure bot operations (service role) don't have conflicting policies
- [ ] Test each auth method independently (user session, admin session, service role)

---

#### Issue 3: Missing Constraints on Service Integrity
**Severity**: MEDIUM  
**Location**: `supabase/migrations/` - Services, Providers, Categories tables  
**Problem**: No foreign key constraints between tables, RLS doesn't validate parent resources:
```typescript
// In place_order function - should validate before using
const { data: service } = await supabaseClient
  .from('services')
  .select('*, providers:provider_id(*), categories:category_id(*)')
  .eq('id', service_id)
  .single() // Could return null but not enforced
```

**Fix**:
```sql
-- Ensure providers table has proper RLS
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service providers readable" ON public.providers
    FOR SELECT USING (true); -- Read-only for all

CREATE POLICY "Admins manage providers" ON public.providers
    FOR ALL USING (public.is_admin());

-- Add foreign key constraints
ALTER TABLE public.services
ADD CONSTRAINT fk_services_provider
FOREIGN KEY (provider_id) REFERENCES public.providers(id) ON DELETE RESTRICT;

ALTER TABLE public.services
ADD CONSTRAINT fk_services_category
FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;
```

**Action Items**:
- [ ] Add foreign key constraints with ON DELETE behavior
- [ ] Ensure join queries validate all parents exist
- [ ] Add database-level validation for service hierarchy

---

### 🔴 CRITICAL: Frontend (Next.js Admin Panel)

#### Issue 4: Admin RLS Fallback to Service Role
**Severity**: CRITICAL  
**Location**: `src/app/admin/page.tsx` (lines 44-74)  
**Problem**:
```typescript
const [usersRes, ordersRes, totalBalanceRes] = await Promise.all([
  supabase.from('users').select('id', { count: 'exact', head: true }),
  // ...
]);

// If RLS denies access, fallback to admin client (service role!)
if ((usersRes.error || !usersRes.count) && role === 'owner') {
  const adminClient = createAdminClient(); // Uses service role key from env
  // ...
}
```

**Problems**:
1. Bypasses RLS entirely if initial query fails
2. No logging of why first query failed
3. Service role key exposed in frontend code
4. Any network/auth error triggers service role fallback

**Fix**:
```typescript
// Option 1: Trust RLS policy, don't fallback
const { data, error, count } = await supabase
  .from('users')
  .select('id', { count: 'exact', head: true });

if (error && error.code === 'PGRST301') { // Policy violation
  return <AccessDenied role={role} />;
}
if (error) {
  throw error; // Let error boundary handle
}

// Option 2: If fallback needed, log it clearly
if (error && role === 'owner') {
  console.warn('User query failed, reason:', error.message);
  // Refetch with explicit error investigation
  const { data: debugData } = await supabase
    .from('admin_roles')
    .select('role')
    .eq('email', user?.email);
  // Log for debugging, then throw
}
```

**Action Items**:
- [ ] Remove silent fallback to admin client in admin pages
- [ ] Add explicit error logging to understand RLS failures
- [ ] Test that admin role checks work WITHOUT service role fallback
- [ ] Move service role operations to Edge Functions (server-only)
- [ ] Ensure frontend never has direct access to SUPABASE_SERVICE_ROLE_KEY

---

#### Issue 5: getAdminContext() Uses Wrong Supabase Client
**Severity**: HIGH  
**Location**: `src/lib/auth.ts` (lines 9-30)  
**Problem**:
```typescript
export async function getAdminContext() {
  const supabase = createClient() // Uses ANON key!
  const { data: { user } } = await supabase.auth.getUser()
  
  // Later queries ALSO use ANON key with RLS:
  const adminClient = createAdminClient() // Only here, too late
  const { data, error } = await adminClient
    .from('admin_roles')
    .select('role')
    .eq('email', email.toLowerCase())
```

**Issue**: First `supabase.auth.getUser()` call uses anon key - OK for reading auth state. But should validate RLS policy for admin_roles works. If it fails, fallback to admin client loses security intent.

**Fix**:
```typescript
export async function getAdminContext() {
  // Get user via anon key (standard auth flow)
  const supabase = createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user?.email) {
    return { user: null, email: null, role: null };
  }

  // Check admin_roles via ANON key first (respects RLS)
  let role: AdminRole | null = null;
  const { data, error: roleError } = await supabase
    .from('admin_roles')
    .select('role')
    .eq('email', user.email.toLowerCase())
    .maybeSingle();

  if (roleError?.code === 'PGRST301') {
    // RLS denied access - not an admin
    return { user, email: user.email, role: null };
  }
  
  if (roleError && roleError.code !== 'PGRST116') { // Not "no rows"
    // Unexpected error - log for debugging
    console.error('[Auth] Unexpected error fetching role:', roleError.message);
    // Don't fallback - let it fail
    throw roleError;
  }

  role = (data?.role as AdminRole) || null;
  return { user, email: user.email, role };
}
```

**Action Items**:
- [ ] Update `getAdminContext()` to NOT use admin client for role lookup
- [ ] Test that non-admin users get `role: null` (RLS denies query)
- [ ] Audit `admin_roles` RLS policy to ensure it's readable only to admins
- [ ] Add error logging for unexpected failures (don't silently return null)

---

### 🟠 HIGH: Bot Layer (Python Handlers)

#### Issue 6: ConversationHandler Return Values Inconsistent
**Severity**: HIGH  
**Location**: `bot/handlers/*.py` - Multiple handlers  
**Problem**: Some handlers don't return `ConversationHandler.END` properly:

```python
# handlers/wallet.py
async def balance_command(update, context):
    # ... handler logic ...
    # Missing return statement! Should return ConversationHandler.END
    
async def wallet_conv_handler():
    return ConversationHandler(
        entry_points=[...],
        states={
            ENTER_AMOUNT: [MessageHandler(...)],
        },
        fallbacks=[...],
    )
    # No explicit END state fallback
```

**Fix**:
```python
async def balance_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Show user balance"""
    # ... implementation ...
    if query:
        await query.edit_message_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    else:
        await update.message.reply_text(text, reply_markup=reply_markup, parse_mode='Markdown')
    # Return appropriate conversation state or END
    return ConversationHandler.END  # Explicitly end conversation

async def add_funds_prompt(update: Update, context: ContextTypes.DEFAULT_TYPE):
    # ... prompt user for amount ...
    return ENTER_AMOUNT  # Transition to next state

async def process_amount(update: Update, context: ContextTypes.DEFAULT_TYPE):
    # ... process amount ...
    return ConversationHandler.END  # Explicitly end
```

**Action Items**:
- [ ] Audit all handler functions in `bot/handlers/` for consistent return values
- [ ] Ensure every state transition returns a valid state or `ConversationHandler.END`
- [ ] Add fallback handler for each `ConversationHandler` to handle cancellations
- [ ] Test conversation flows don't hang (missing END returns)

---

#### Issue 7: Database Calls Missing Error Handling
**Severity**: HIGH  
**Location**: `bot/handlers/*.py` - Multiple Supabase calls  
**Problem**:
```python
# handlers/orders.py
response = supabase.table("users").select(...).eq(...).execute()
if not response.data:  # What if execute() raises an exception?
    return
    
# Better:
try:
    response = supabase.table("users").select(...).eq(...).execute()
except Exception as e:
    logger.error(f"Database error: {e}")
    await update.message.reply_text("Database error, please try again.")
    return ConversationHandler.END
```

**Fix**:
```python
async def services_list(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Fetch and display services"""
    try:
        response = supabase.table("services") \
            .select("*") \
            .eq("is_active", True) \
            .execute()
        
        if not response.data:
            await update.message.reply_text("No services available.")
            return
        
        # ... process services ...
    except Exception as e:
        logger.error(f"Error fetching services: {e}")
        await update.message.reply_text(
            "⚠️ Error loading services. Please try again later."
        )
        return ConversationHandler.END
```

**Action Items**:
- [ ] Wrap all Supabase calls in try-except blocks
- [ ] Log errors with context (user ID, operation)
- [ ] Return user-friendly error messages
- [ ] Ensure exceptions don't crash the bot

---

#### Issue 8: Missing BOT_INTERNAL_KEY Validation
**Severity**: MEDIUM  
**Location**: `bot/main.py` - No validation that BOT_INTERNAL_KEY is set  
**Problem**:
```python
BOT_INTERNAL_KEY = os.getenv("BOT_INTERNAL_KEY")
# No check if it's set, Edge Functions will fail if key not configured
```

**Fix**:
```python
# In config.py
BOT_INTERNAL_KEY = os.getenv("BOT_INTERNAL_KEY")
if not BOT_INTERNAL_KEY:
    raise ValueError("BOT_INTERNAL_KEY is not set in environment")
```

**Action Items**:
- [ ] Add validation that BOT_INTERNAL_KEY is set on bot startup
- [ ] Validate key is at least 32 characters (strong enough)
- [ ] Document in `.env.example` that this must be a strong random key

---

### 🟠 HIGH: Edge Functions (TypeScript)

#### Issue 9: Auth Header Validation Incomplete
**Severity**: HIGH  
**Location**: `supabase/functions/place_order/index.ts` (lines 27-35)  
**Problem**:
```typescript
const authHeader = req.headers.get('authorization') || ''
const botKeyHeader = req.headers.get('x-bot-key') || req.headers.get('X-Bot-Key') || ''
const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7) : ''
const botInternalKey = Deno.env.get('BOT_INTERNAL_KEY') || ''
const usingBotKey = botKeyHeader !== '' && botInternalKey !== '' && botKeyHeader === botInternalKey

// Later:
if (!usingBotKey && !token) {
  return unauthorized()
}
```

**Issues**:
1. Both bot key AND token could be invalid, but code accepts either
2. If BOT_INTERNAL_KEY not set, any request with x-bot-key header is rejected (good) but silently
3. Token validation only checks existence, not validity:
```typescript
if (!usingBotKey) {
  const { data: authUser } = await supabaseClient.auth.getUser(token)
  // What if token is invalid? getUser() might not throw
}
```

**Fix**:
```typescript
// Validate authentication
let userId: string | null = null;

if (botKeyHeader) {
  // Bot is using internal key
  if (!botInternalKey) {
    console.error('BOT_INTERNAL_KEY not configured');
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Server configuration error' 
    }), { status: 500, headers: corsHeaders });
  }
  
  if (botKeyHeader !== botInternalKey) {
    console.error('Invalid bot key');
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Unauthorized' 
    }), { status: 401, headers: corsHeaders });
  }
  
  // Bot key is valid, user_id should be in body
  userId = body.user_id;
  if (!userId) {
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'user_id required for bot requests' 
    }), { status: 400, headers: corsHeaders });
  }
} else if (token) {
  // Client using Bearer token
  try {
    const { data, error } = await supabaseClient.auth.getUser(token);
    if (error || !data.user?.id) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Invalid or expired token',
        code: 'AUTH_INVALID_TOKEN'
      }), { status: 401, headers: corsHeaders });
    }
    userId = data.user.id;
    
    // Validate request is for their own user_id
    if (String(userId) !== String(body.user_id)) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Cannot place order for another user',
        code: 'FORBIDDEN'
      }), { status: 403, headers: corsHeaders });
    }
  } catch (authError) {
    console.error('Auth validation error:', authError);
    return new Response(JSON.stringify({ 
      success: false, 
      error: 'Authentication failed'
    }), { status: 500, headers: corsHeaders });
  }
} else {
  return new Response(JSON.stringify({ 
    success: false, 
    error: 'Missing authentication',
    code: 'UNAUTHORIZED'
  }), { status: 401, headers: corsHeaders });
}
```

**Action Items**:
- [ ] Refactor auth validation to be explicit about allowed methods
- [ ] Always validate that user_id in body matches authenticated user
- [ ] Handle auth errors with proper status codes and logging
- [ ] Test both bot key and Bearer token paths independently

---

#### Issue 10: Webhook Signature Verification Fallback
**Severity**: HIGH  
**Location**: `supabase/functions/webhook_heleket/index.ts` (lines 46-62)  
**Problem**:
```typescript
const expectedSign = await md5(b64Text + apiKey);

if (signature.toLowerCase() !== expectedSign.toLowerCase()) {
  // Fallback check without slash escaping
  const fallbackJson = JSON.stringify(payloadToSign);
  const fallbackB64 = base64Encode(new TextEncoder().encode(fallbackJson));
  const fallbackSign = await md5(fallbackB64 + apiKey);
  
  if (signature.toLowerCase() !== fallbackSign.toLowerCase()) {
     throw new Error('Invalid signature');
  }
  console.log('Signature matched via fallback'); // SECURITY RISK!
}
```

**Issues**:
1. Accepts EITHER correct signature OR fallback - defeats purpose
2. Logs successful fallback verification - indicates hash algorithm issue
3. No alert that Heleket signature is different than expected

**Fix**:
```typescript
// Use only ONE signature algorithm - document which one Heleket uses
const compactJson = JSON.stringify(payloadToSign).replace(/\//g, '\\/');
const b64Text = base64Encode(new TextEncoder().encode(compactJson));
const expectedSign = await md5(b64Text + apiKey);

if (signature.toLowerCase() !== expectedSign.toLowerCase()) {
  console.error(`Signature mismatch for order: ${reference}`);
  console.error(`  Received: ${signature}`);
  console.error(`  Expected: ${expectedSign}`);
  console.error(`  Payload: ${compactJson}`);
  
  // Don't accept invalid signatures
  return new Response(JSON.stringify({ 
    success: false, 
    error: 'Invalid signature' 
  }), { status: 403, headers: corsHeaders });
}

console.log(`Valid signature verified for order: ${reference}`);
```

**Action Items**:
- [ ] Confirm with Heleket which JSON encoding they use
- [ ] Remove fallback signature check
- [ ] Add comprehensive logging for signature validation
- [ ] Test webhook with Heleket's actual signature
- [ ] Set up alerts if signature validation fails

---

#### Issue 11: Idempotency Key Check Incomplete
**Severity**: MEDIUM  
**Location**: `supabase/functions/place_order/index.ts` (lines 59-67)  
**Problem**:
```typescript
if (idempotencyKey) {
  const { data: existingKey } = await supabaseClient
    .from('idempotency_keys')
    .select('*')
    .eq('key', idempotencyKey)
    .single()
  
  if (existingKey) {
    return new Response(JSON.stringify(existingKey.response_body), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: existingKey.status_code || 200
    })
  }
}
// No error handling if .single() fails
```

**Issues**:
1. `.single()` throws if 0 or 2+ rows returned - no error handling
2. Idempotency key stored AFTER order creation - could fail before storing
3. No expiration on idempotency keys (memory leak)

**Fix**:
```typescript
const idempotencyKey = req.headers.get('x-idempotency-key') || req.headers.get('X-Idempotency-Key');

if (idempotencyKey) {
  try {
    const { data: existingRecord, error: lookupError } = await supabaseClient
      .from('idempotency_keys')
      .select('response_body, status_code, created_at')
      .eq('key', idempotencyKey)
      .maybeSingle(); // Use maybeSingle to avoid throw on 0 rows
    
    if (lookupError && lookupError.code !== 'PGRST116') {
      console.error('Idempotency lookup error:', lookupError);
      throw lookupError;
    }
    
    if (existingRecord) {
      // Return cached response
      console.log(`Returning cached response for idempotency key: ${idempotencyKey}`);
      return new Response(JSON.stringify(existingRecord.response_body), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: existingRecord.status_code || 200,
        headers: { ...corsHeaders, 'x-idempotent-replay': 'true' }
      });
    }
  } catch (error) {
    // Don't block request on idempotency check failure
    console.error('Idempotency check failed:', error);
    // Continue to process request
  }
}

// ... process order ...

// AFTER success, store idempotency key
if (idempotencyKey) {
  const { error: storeError } = await supabaseClient
    .from('idempotency_keys')
    .insert({
      key: idempotencyKey,
      response_body: { success: true, order_id: orderRecord.id, ... },
      status_code: 200,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hour expiry
    });
  
  if (storeError) {
    console.error('Failed to store idempotency key:', storeError);
    // Don't fail the whole request if idempotency storage fails
  }
}
```

**Action Items**:
- [ ] Change `.single()` to `.maybeSingle()` in idempotency lookup
- [ ] Move idempotency storage to AFTER successful order creation
- [ ] Add TTL/expiration to idempotency keys (24-48 hours)
- [ ] Test idempotent behavior with duplicate requests
- [ ] Create `idempotency_keys` table if not exists

---

### 🟡 MEDIUM: Configuration & Deployment

#### Issue 12: Webhook URL Warning
**Severity**: MEDIUM  
**Location**: `bot/main.py` (line ~95)  
**Problem**:
```python
if WEBHOOK_URL:
    logger.info(f"Setting webhook to: {WEBHOOK_URL}")
    await ptb_application.bot.set_webhook(url=WEBHOOK_URL, ...)
else:
    logger.warning("WEBHOOK_URL not set. Bot will not receive updates until webhook is configured.")
```

When WEBHOOK_URL not set, bot falls back to polling - inefficient for production.

**Fix**:
```python
# In .env.example, make this explicit:
WEBHOOK_URL=https://your-production-domain.com/api/telegram/webhook
PORT=8080

# In main.py, add startup validation:
@asynccontextmanager
async def lifespan(app: FastAPI):
    global ptb_application
    
    # Validate required config
    if not TELEGRAM_TOKEN:
        raise ValueError("TELEGRAM_TOKEN is not set")
    if not SUPABASE_URL:
        raise ValueError("SUPABASE_URL is not set")
    if not WEBHOOK_URL and not os.getenv("ENABLE_POLLING"):
        raise ValueError(
            "WEBHOOK_URL is required for production. "
            "Either set WEBHOOK_URL or set ENABLE_POLLING=true for local testing."
        )
    
    # ... rest of setup ...
```

**Action Items**:
- [ ] Add startup validation for required environment variables
- [ ] Document webhook setup in README
- [ ] Create `.env.example` with all required variables
- [ ] Add Telegram bot health check endpoint

---

#### Issue 13: Missing Service Role Key Validation
**Severity**: HIGH  
**Location**: Frontend and Edge Functions  
**Problem**: `SUPABASE_SERVICE_ROLE_KEY` is used in:
- `src/lib/supabase/admin.ts` - Exposed to frontend!
- `supabase/functions/*/index.ts` - Correct usage

**Fix**: Move all service role operations to Edge Functions:
```typescript
// DON'T expose in frontend
// src/lib/supabase/admin.ts should NOT exist

// Instead, in frontend, only use createClient() with anon key
const supabase = createClient(); // Uses NEXT_PUBLIC_SUPABASE_ANON_KEY only
```

Create Edge Function for admin operations:
```typescript
// supabase/functions/admin/get-stats/index.ts
serve(async (req) => {
  // Verify admin role using anon client
  const authHeader = req.headers.get('authorization');
  if (!authHeader) return unauthorized();
  
  const token = authHeader.slice(7); // Remove "Bearer "
  
  // Verify admin access via RLS
  const anonClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: adminCheck } = await anonClient
    .from('admin_roles')
    .select('role')
    .eq('email', /* decoded JWT email */)
    .single();
  
  if (!adminCheck) return forbidden();
  
  // Now use service role for the actual query
  const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const stats = await serviceClient.from('users').select('count');
  
  return stats;
});
```

**Action Items**:
- [ ] Delete `src/lib/supabase/admin.ts` or make it private/server-only
- [ ] Replace all `createAdminClient()` calls with Edge Function calls
- [ ] Ensure `SUPABASE_SERVICE_ROLE_KEY` is never accessible in frontend code
- [ ] Add environment variable validation in build process
- [ ] Audit git history to ensure service role key wasn't committed

---

## Summary Table of Issues

| Issue | Severity | Layer | Impact | Effort |
|-------|----------|-------|--------|--------|
| 1. RLS Recursion | CRITICAL | DB | Admin pages hang/timeout | HIGH |
| 2. Auth Context Mismatch | HIGH | DB | Inconsistent access control | HIGH |
| 3. Service Integrity | MEDIUM | DB | Data corruption | MEDIUM |
| 4. RLS Fallback Logic | CRITICAL | Frontend | Security bypass | MEDIUM |
| 5. Wrong Client in Auth | HIGH | Frontend | RLS validation fails | LOW |
| 6. Missing Returns | HIGH | Bot | Conversations hang | MEDIUM |
| 7. No Error Handling | HIGH | Bot | Silent failures | MEDIUM |
| 8. No Key Validation | MEDIUM | Bot | Startup errors | LOW |
| 9. Incomplete Auth Check | HIGH | Edge Fn | Invalid requests accepted | HIGH |
| 10. Webhook Fallback | HIGH | Edge Fn | Could accept fake payments | HIGH |
| 11. Idempotency Issues | MEDIUM | Edge Fn | Duplicate charges | MEDIUM |
| 12. Webhook Warning | MEDIUM | Config | Inefficient polling | LOW |
| 13. Service Role Exposed | HIGH | Frontend | Key compromise risk | HIGH |

---

## Recommended Fix Order

### Phase 1: CRITICAL (Do First - Security Risk)
1. **Issue 4** - Remove admin client fallback from frontend
2. **Issue 13** - Delete exposed service role key from frontend
3. **Issue 10** - Fix webhook signature verification

### Phase 2: CRITICAL (Do Second - Data Integrity)
4. **Issue 1** - Fix RLS recursion with security definer functions
5. **Issue 9** - Complete auth header validation in Edge Functions
6. **Issue 11** - Fix idempotency key handling

### Phase 3: HIGH (Do Third - Functionality)
7. **Issue 2** - Ensure consistent auth context in all RLS policies
8. **Issue 5** - Fix getAdminContext() to use correct client
9. **Issue 6** - Add missing return statements in bot handlers
10. **Issue 7** - Add error handling to all database calls

### Phase 4: MEDIUM (Do Fourth - Polish)
11. **Issue 3** - Add foreign key constraints to database
12. **Issue 8** - Add environment variable validation
13. **Issue 12** - Improve webhook configuration

---

## Testing Checklist

After fixes, verify:

```
[ ] Bot receives updates (webhook or polling)
[ ] Admin can login and see dashboard
[ ] Admin can view users without timeout
[ ] Regular user cannot access admin pages
[ ] Orders can be placed without duplicates
[ ] Webhook from Heleket is verified correctly
[ ] Conversation flows complete without hanging
[ ] Database errors show user-friendly messages
[ ] All required env vars are validated on startup
[ ] Service role key is never exposed to frontend
```

---

## Next Steps

1. **Implement fixes in priority order** (Phase 1 → Phase 2 → Phase 3 → Phase 4)
2. **Create tests for each fix** before deploying
3. **Review RLS policies line-by-line** for other issues
4. **Audit all database queries** for missing error handling
5. **Run security scan** on Edge Functions before production

Need help implementing any of these fixes? I can code them directly.

