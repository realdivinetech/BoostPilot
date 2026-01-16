import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { action } = await req.json();
  const orderId = params.id;

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const user = await getOrCreateUser(adminSupabase, telegramUser);

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Verify order ownership using admin client (bypassing RLS)
  const { data: order } = await adminSupabase
    .from('orders')
    .select('*, services(*)')
    .eq('id', orderId)
    .eq('user_id', user.id)
    .single();

  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  // Trigger Edge Function for Provider API Call
  const { data, error } = await adminSupabase.functions.invoke('provider_action', {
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
    const status = (error as any)?.status && typeof (error as any).status === 'number'
      ? (error as any).status
      : 500;
    const message = (data as any)?.error || error.message || 'Provider action failed';
    return NextResponse.json({ error: message }, { status });
  }

  if (!data || (data as any)?.success === false) {
    const message = (data as any)?.error || (data as any)?.message || 'Action failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  return NextResponse.json(data);
}
