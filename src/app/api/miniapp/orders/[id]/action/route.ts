import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { action } = await req.json();
  const resolvedParams = await params;
  const orderId = resolvedParams.id;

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
    console.error(`[Order Action API] Edge Function invocation failed for order ${orderId}:`, error);
    const status = (error as any)?.status && typeof (error as any).status === 'number'
      ? (error as any).status
      : 500;
    
    // Attempt to extract a better error message if available
    let message = 'Provider action failed';
    if (data && (data as any).error) message = (data as any).error;
    else if (data && (data as any).message) message = (data as any).message;
    else if (error.message && error.message !== 'Edge Function returned a non-2xx status code') message = error.message;

    return NextResponse.json({ error: message, success: false }, { status });
  }

  if (!data || (data as any).success === false) {
    const message = (data as any)?.error || (data as any)?.message || 'Action failed';
    console.warn(`[Order Action API] Provider rejected ${action} for order ${orderId}:`, message);
    return NextResponse.json({ error: message, success: false }, { status: 400 });
  }

  return NextResponse.json({ ...data, success: true });
}
