import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { action } = await req.json();
  const orderId = params.id;

  const supabase = createAdminClient();
  
  // Get user UUID
  const { data: dbUser } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', user.id)
    .single();

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Verify order ownership
  const { data: order } = await supabase
    .from('orders')
    .select('*, services(*)')
    .eq('id', orderId)
    .eq('user_id', dbUser.id)
    .single();

  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  // Trigger Edge Function for Provider API Call
  const { data, error } = await supabase.functions.invoke('provider_action', {
    body: {
      order_id: orderId,
      action: action, // 'cancel' or 'refill'
      provider_order_id: order.provider_order_id
    },
    headers: {
      'x-bot-key': process.env.BOT_INTERNAL_KEY || ''
    }
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
