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

  console.log('[Order API] Invoking place_order with:', payload);

  const { data, error } = await supabase.functions.invoke('place_order', {
    body: payload,
    headers: {
      'x-bot-key': process.env.BOT_INTERNAL_KEY || ''
    }
  });

  if (error) {
    console.error('[Order API] Edge Function Error:', error);
    return NextResponse.json({ 
      error: error.message,
      details: error instanceof Error ? error.stack : undefined
    }, { status: 500 });
  }

  console.log('[Order API] Edge Function Success:', data);

  return NextResponse.json(data);
}
