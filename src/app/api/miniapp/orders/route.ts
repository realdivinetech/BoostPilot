import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
  // Always use admin client for user lookup/creation
  const dbUser = await getOrCreateUser(adminSupabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Allow client to request a larger limit when needed for diagnostics
  const url = new URL(req.url);
  const limitParam = url.searchParams.get('limit');
  const limit = Math.min(1000, Math.max(10, Number(limitParam) || 100));

  // Use admin client for orders (bypassing RLS since miniapp users don't have Supabase session)
  const { data: orders, error } = await adminSupabase
    .from('orders')
    .select('id, service_id, link, quantity, status, charge, charge_usd, currency, start_count, remaining, created_at, refill_status, refill_expiry')
    .eq('user_id', dbUser.id)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(orders, {
    headers: {
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  });
}

export async function POST(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { serviceId, link, quantity, promo_code, runs, interval, details, termsAccepted } = body;

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const dbUser = await getOrCreateUser(adminSupabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Update terms acceptance if provided and not already accepted
  if (termsAccepted && !dbUser.terms_accepted) {
    console.log('[Order API] Updating user terms acceptance for:', dbUser.id);
    await adminSupabase
      .from('users')
      .update({ 
        terms_accepted: true, 
        ndpr_consent: true, 
        consent_date: new Date().toISOString() 
      })
      .eq('id', dbUser.id);
  }

  console.log('[Order API] Received request:', {
    userId: dbUser.id,
    serviceId,
    quantity,
    hasPromo: !!promo_code,
    isDrip: !!runs
  });

  // Ensure numeric types are correct
  const payload = {
    user_id: dbUser.id,
    service_id: Number(serviceId),
    link,
    quantity: Number(quantity),
    promo_code: promo_code || null,
    runs: runs ? Number(runs) : null,
    interval: interval ? Number(interval) : null,
    details: details || {}
  };

  const botInternalKey = process.env.BOT_INTERNAL_KEY || '';
  if (!botInternalKey) {
    console.warn('[Order API] Warning: BOT_INTERNAL_KEY is not set in environment variables');
  }

  console.log('[Order API] Invoking place_order with:', payload);

  const { data, error } = await adminSupabase.functions.invoke('place_order', {
    body: payload,
    headers: {
      'x-bot-key': botInternalKey
    }
  });

  if (error) {
    console.error('[Order API] Edge Function Invocation Error:', error);
    
    let status = 500;
    let errorMessage = error.message;
    let errorCode = 'EDGE_FUNCTION_ERROR';

    // Check if it's a FunctionsHttpError from Supabase
    if (error.name === 'FunctionsHttpError' || (error as any).context) {
      const httpError = error as any;
      status = httpError.context?.status || 500;
      
      try {
        // FunctionsHttpError in recent versions of supabase-js 
        // has the response body in the error object or context
        if (httpError.context && typeof httpError.context.json === 'function') {
          const body = await httpError.context.json();
          return NextResponse.json(body, { status: status });
        } else if (error.message) {
          // Sometimes the message itself is the JSON string
          const parsed = JSON.parse(error.message);
          return NextResponse.json(parsed, { status: status });
        }
      } catch (e) {
        // Not JSON or failed to parse, use existing errorMessage
        console.warn('[Order API] Failed to parse Edge Function error body:', e);
      }
    }

    return NextResponse.json({ 
      success: false,
      error: errorMessage,
      code: errorCode,
      status: status
    }, { status: status });
  }

  if (data && data.success === false) {
    console.error('[Order API] Edge Function Logic Error:', data);
    return NextResponse.json(data, { status: 400 });
  }

  console.log('[Order API] Edge Function Success:', data);
  return NextResponse.json(data);
}
