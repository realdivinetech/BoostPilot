import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const dbUser = await getOrCreateUser(supabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const { data: orders, error } = await supabase
    .from('orders')
    .select('*, services(*, providers(name))')
    .eq('user_id', dbUser.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(orders);
}

export async function POST(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { serviceId, link, quantity, promo_code, runs, interval, details } = body;

  const supabase = createAdminClient();
  const dbUser = await getOrCreateUser(supabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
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

  const { data, error } = await supabase.functions.invoke('place_order', {
    body: payload,
    headers: {
      'x-bot-key': botInternalKey
    }
  });

  if (error) {
    console.error('[Order API] Edge Function Invocation Error:', error);
    // If it's a FunctionsHttpError, it might have more details
    const status = (error as any).status || 500;
    let errorMessage = error.message;
    let errorCode = 'EDGE_FUNCTION_ERROR';

    try {
      // Try to parse error message if it's JSON
      const parsed = JSON.parse(error.message);
      errorMessage = parsed.error || errorMessage;
      errorCode = parsed.code || errorCode;
    } catch (e) {
      // Not JSON, use as is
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
