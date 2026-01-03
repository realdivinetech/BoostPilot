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

  // Fetch FX rates for notification conversion
  const { data: fxRates } = await supabase.from('fx_rates').select('*');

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
      charge,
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
        username,
        currency
      ),
      is_manual_override
    `)
    .in('status', ['pending', 'processing', 'in_progress', 'refilling'])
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

      const rawStatus = (providerStatus.status || '').toLowerCase().replace(/[\s_-]/g, '');
      let newStatus = order.status;

      // Map provider status to our enum
      if (['completed', 'complete', 'success'].includes(rawStatus)) newStatus = 'completed';
      else if (['processing'].includes(rawStatus)) newStatus = 'processing';
      else if (['pending'].includes(rawStatus)) newStatus = 'pending';
      else if (['inprogress', 'in_progress', 'delivering'].includes(rawStatus)) newStatus = 'in_progress';
      else if (['partial'].includes(rawStatus)) newStatus = 'partial';
      else if (['cancelled', 'canceled', 'rejected'].includes(rawStatus)) newStatus = 'cancelled';
      else if (['refunded'].includes(rawStatus)) newStatus = 'refunded';
      else if (['refilling', 'refill'].includes(rawStatus)) newStatus = 'refilling';
      else if (['failed', 'error'].includes(rawStatus)) newStatus = 'failed';

      // Skip update if admin manually set status and provider status hasn't reached a final state
      // This allows manual overrides to persist while still allowing provider to "finish" the order
      const isFinalStatus = ['completed', 'partial', 'cancelled', 'refunded', 'failed'].includes(newStatus);
      if (order.is_manual_override && !isFinalStatus) {
        results.push({ id: order.id, status: 'skipped', message: 'Manual override active' });
        continue;
      }

      if (newStatus !== order.status) {
        // Update database
        const { error: updateError } = await supabase
          .from('orders')
          .update({ 
            status: newStatus,
            delivered: providerStatus.remains !== undefined ? (order.quantity - Number(providerStatus.remains)) : undefined,
            remaining: providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined,
            updated_at: new Date().toISOString(),
            // Clear manual override if provider finished the order
            is_manual_override: isFinalStatus ? false : order.is_manual_override
          })
          .eq('id', order.id);

        if (!updateError) {
          updatedCount++;
          
          // Notify user via Telegram
          const statusEmoji = {
            'pending': '⏳',
            'processing': '⚙️',
            'in_progress': '🔄',
            'completed': '✅',
            'partial': '⚠️',
            'cancelled': '🚫',
            'refilling': '♻️',
            'refunded': '↩️',
            'failed': '❌'
          }[newStatus as string] || 'ℹ️';

          // Convert USD charge to user's display currency
          let displayCharge = order.charge || 0;
          let displayCurrency = 'USD';
          const userPrefCurrency = user.currency || 'USD';
          
          if (userPrefCurrency !== 'USD' && fxRates) {
            const rate = fxRates.find(r => r.target_currency === userPrefCurrency);
            if (rate) {
              displayCharge = displayCharge * rate.rate * (1 + (rate.spread_pct / 100));
              displayCurrency = userPrefCurrency;
            }
          }

          const message = newStatus === 'completed'
            ? `🎉 **Order Completed!**\n` +
              `━━━━━━━━━━━━━━━━━━━━━━\n\n` +
              `Your order for **${service.name}** is now finished.\n\n` +
              `🆔 **Order ID:** \`${order.id.split('-')[0]}\`\n` +
              `🔢 **Quantity:** ${order.quantity.toLocaleString()}\n` +
              `✅ **Status:** COMPLETED\n\n` +
              `Thank you for choosing BoostPilot! 🚀`
            : `🔔 **Order Update**\n` +
              `━━━━━━━━━━━━━━━━━━━━━━\n\n` +
              `Your order for **${service.name}** has been updated.\n\n` +
              `🆔 **Order ID:** \`${order.id.split('-')[0]}\`\n` +
              `✅ **New Status:** ${newStatus.toUpperCase().replace('_', ' ')} ${statusEmoji}\n` +
              `🔢 **Quantity:** ${order.quantity.toLocaleString()}\n` +
              `💰 **Cost:** ${displayCurrency} ${displayCharge.toFixed(2)}\n\n` +
              `Check details in the **Mini App**!`;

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

          // Handle Refunds for failed, cancelled, or partial statuses
          if (['failed', 'cancelled', 'partial', 'refunded'].includes(newStatus)) {
            let refundAmount = order.charge || order.cost || 0;
            
            if (newStatus === 'partial' && providerStatus.remains !== undefined && order.quantity > 0) {
              const unitPrice = (order.charge || order.cost || 0) / order.quantity;
              refundAmount = Math.floor(Number(providerStatus.remains) * unitPrice * 100) / 100;
            }

            if (refundAmount > 0) {
              // Increment user balance (balance is in USD)
              await supabase.rpc('increment_balance', { 
                p_user_id: order.user_id, 
                p_amount: refundAmount 
              });
              
              // Log refund transaction
              await supabase.from('transactions').insert({
                user_id: order.user_id,
                type: 'refund',
                amount: refundAmount,
                currency: 'USD',
                status: 'success',
                metadata: { 
                  order_id: order.id, 
                  reason: `Auto-sync: ${newStatus}`,
                  original_charge: order.charge,
                  original_cost: order.cost,
                  quantity: order.quantity,
                  remains: providerStatus.remains
                }
              });
            }
          }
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
