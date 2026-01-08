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

  const { serviceId, link, quantity, promo_code, runs, interval, details } = await req.json();

  const supabase = createAdminClient();
  const dbUser = await getOrCreateUser(supabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Invoke place_order Edge Function
  console.log('Invoking place_order with body:', {
    user_id: dbUser.id,
    service_id: serviceId,
    link,
    quantity,
    promo_code,
    runs,
    interval,
    details
  });

  const { data, error } = await supabase.functions.invoke('place_order', {
    body: {
      user_id: dbUser.id,
      service_id: serviceId,
      link,
      quantity,
      promo_code,
      runs,
      interval,
      details
    },
    headers: {
      'x-bot-key': process.env.BOT_INTERNAL_KEY || ''
    }
  });

  if (error) {
    console.error('Edge Function Error:', error);
    return NextResponse.json({ 
      error: error.message,
      context: 'Edge Function Invoke Failed'
    }, { status: 500 });
  }

  console.log('Edge Function Success Data:', data);

  return NextResponse.json(data);
}
