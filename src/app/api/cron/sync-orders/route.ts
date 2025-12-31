import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { orderStatus } from '@/lib/providers/adapters';
import { sendTelegramMessage } from '@/lib/telegram';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request) {
  // Security check for cron (simple header check or check if it's from Vercel/GitHub)
  // For now, we'll use a secret key from env
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();

  // 1. Fetch orders that are not in a final state
  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select(`
      id,
      provider_order_id,
      status,
      user_id,
      quantity,
      cost,
      currency,
      services (
        name,
        provider_id,
        providers (
          id,
          name,
          api_url,
          api_key
        )
      ),
      users (
        telegram_id,
        username
      )
    `)
    .in('status', ['pending', 'processing'])
    .not('provider_order_id', 'is', null);

  if (ordersError) {
    return NextResponse.json({ error: ordersError.message }, { status: 500 });
  }

  if (!orders || orders.length === 0) {
    return NextResponse.json({ message: 'No orders to sync' });
  }

  let updatedCount = 0;
  const results = [];

  for (const order of orders) {
    const service = order.services as any;
    const provider = service?.providers;
    const user = order.users as any;

    if (!provider || !provider.api_url || !provider.api_key) {
      results.push({ id: order.id, status: 'error', message: 'Provider info missing' });
      continue;
    }

    try {
      const providerStatus = await orderStatus(provider, order.provider_order_id);
      
      if (providerStatus.error) {
        results.push({ id: order.id, status: 'error', message: providerStatus.error });
        continue;
      }

      const rawStatus = (providerStatus.status || '').toLowerCase();
      let newStatus = order.status;

      // Map provider status to our enum
      if (['completed', 'complete'].includes(rawStatus)) newStatus = 'complete';
      else if (['processing', 'inprogress', 'in progress', 'pending'].includes(rawStatus)) {
        newStatus = rawStatus === 'pending' ? 'pending' : 'processing';
      }
      else if (['partial'].includes(rawStatus)) newStatus = 'partial';
      else if (['cancelled', 'canceled'].includes(rawStatus)) newStatus = 'cancelled';
      else if (['refunded'].includes(rawStatus)) newStatus = 'refunded';
      else if (['failed', 'error'].includes(rawStatus)) newStatus = 'failed';

      if (newStatus !== order.status) {
        // Update database
        const { error: updateError } = await supabase
          .from('orders')
          .update({ 
            status: newStatus,
            delivered: providerStatus.remains !== undefined ? (order.quantity - Number(providerStatus.remains)) : undefined,
            remaining: providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined,
            updated_at: new Date().toISOString()
          })
          .eq('id', order.id);

        if (!updateError) {
          updatedCount++;
          
          // Notify user via Telegram
          const statusEmoji = {
            'complete': '✅',
            'partial': '⚠️',
            'cancelled': '🚫',
            'refunded': '↩️',
            'failed': '❌',
            'processing': '⚙️'
          }[newStatus as string] || 'ℹ️';

          const message = newStatus === 'complete'
            ? `🎉 **Order Completed!**\n\n` +
              `Your order for **${service.name}** is now finished.\n\n` +
              `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
              `🔢 Quantity: ${order.quantity}\n` +
              `✅ Status: COMPLETED\n\n` +
              `Thank you for choosing BoostPilot! 🚀`
            : `🔔 **Order Update**\n\n` +
              `Your order for **${service.name}** has been updated to **${newStatus.toUpperCase()}** ${statusEmoji}\n\n` +
              `🆔 Order ID: \`${order.id.split('-')[0]}\`\n` +
              `🔢 Quantity: ${order.quantity}\n` +
              `💰 Cost: ${order.currency} ${order.cost}\n\n` +
              `Check details in the Mini App!`;

          await sendTelegramMessage(user.telegram_id, message);
          
          // Also insert into notifications table
          await supabase.from('notifications').insert({
            user_id: order.user_id,
            type: 'order_status',
            payload: {
              order_id: order.id,
              status: newStatus,
              service_name: service.name
            },
            status: 'sent'
          });
        }
      }

      results.push({ id: order.id, oldStatus: order.status, newStatus, providerStatus: rawStatus });
    } catch (err: any) {
      results.push({ id: order.id, status: 'error', message: err.message });
    }
  }

  return NextResponse.json({ 
    processed: orders.length, 
    updated: updatedCount,
    results 
  });
}
