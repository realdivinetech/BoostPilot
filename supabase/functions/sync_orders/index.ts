import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseKey) {
      console.error('[Sync Orders] Missing Supabase environment variables')
      return new Response(JSON.stringify({ error: 'Missing environment variables' }), { status: 500, headers: corsHeaders })
    }

    const supabaseClient = createClient(supabaseUrl, supabaseKey)

    // 1. Fetch processing or refilling orders with provider info
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select(`
        id, 
        provider_order_id, 
        refill_id,
        service_id, 
        status, 
        refill_status,
        user_id, 
        cost, 
        charge,
        quantity, 
        remaining,
        start_count,
        currency, 
        is_manual_override,
        last_sync_at,
        services (
          name,
          provider_id,
          providers (
            id,
            name,
            api_url,
            api_key
          )
        )
      `)
      .or('status.in.(pending,processing,refilling,in_progress),refill_status.in.(pending,processing)')
      .not('provider_order_id', 'is', null)
      .eq('is_manual_override', false)
      .order('last_sync_at', { ascending: true, nullsFirst: true }) // Sync least recently synced first
      .limit(500)

    if (error) throw error
    
    // 1b. Pre-fetch User Data and FX Rates for notifications
    const userIds = orders && orders.length > 0 ? [...new Set(orders.map(o => o.user_id))] : [];
    
    // 2. Process all 'queued' notifications (including those from triggers)
    // We do this BEFORE returning if no orders, so notifications still go out
    const botToken = Deno.env.get('BOT_TOKEN')
    const { data: queuedNotifications } = await supabaseClient
      .from('notifications')
      .select('*, users(telegram_id, currency)')
      .eq('status', 'queued')
      .limit(100);

    if (queuedNotifications && queuedNotifications.length > 0) {
      console.log(`[Sync Orders] Processing ${queuedNotifications.length} queued notifications`);
      
      for (const notif of queuedNotifications) {
        try {
          const userData = notif.users;
          if (userData?.telegram_id && botToken) {
            const payload = notif.payload;
            const type = notif.type;
            let message = '';

            if (type === 'order_status') {
              const status = payload.status;
              const serviceName = payload.service_name || 'Service';
              const orderId = payload.order_id;
              const quantity = payload.quantity;
              const charge = payload.charge || 0;
              const currency = payload.currency || 'USD';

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
              }[status] || 'ℹ️';

              if (status === 'completed') {
                message = `🎉 *Order Completed!*\n\n` +
                  `Your order for *${serviceName}* is now finished.\n\n` +
                  `🆔 ID: \`${String(orderId).split('-')[0]}\`\n` +
                  `🔢 Quantity: ${quantity}\n` +
                  `✅ Status: COMPLETED\n\n` +
                  `Thank you for choosing BoostPilot! 🚀`;
              } else if (status === 'pending') {
                message = `🛒 *Order Placed!*\n\n` +
                  `Your order for *${serviceName}* has been received and is now processing.\n\n` +
                  `🆔 Order ID: \`${String(orderId).split('-')[0]}\`\n` +
                  `🔢 Quantity: ${quantity}\n` +
                  `💰 Charge: ${currency} ${Number(charge).toFixed(2)}\n\n` +
                  `We'll notify you when the status updates! 🚀`;
              } else {
                message = `🔔 *Order Update*\n\n` +
                  `Your order for *${serviceName}* has been updated to *${String(status).toUpperCase().replace('_', ' ')}* ${statusEmoji}\n\n` +
                  `🆔 Order ID: \`${String(orderId).split('-')[0]}\`\n` +
                  `🔢 Quantity: ${quantity}\n` +
                  `💰 Cost: ${currency} ${Number(charge).toFixed(2)}\n\n` +
                  `Check details in the Mini App!`;
              }
            } else if (type === 'deposit_success') {
              const amount = payload.amount || 0;
              const currency = payload.currency || 'USD';
              const reference = payload.reference || 'N/A';
              message = `💰 *Deposit Successful!*\n\n` +
                `Your deposit has been processed and your balance updated.\n\n` +
                `💵 Amount: *${currency} ${Number(amount).toFixed(2)}*\n` +
                `🆔 Reference: \`${reference}\`\n\n` +
                `Thank you for topping up! 🚀`;
            } else if (type === 'large_deposit') {
              const amount = payload.amount || 0;
              const reference = payload.reference || 'N/A';
              message = `⚠️ *Large Deposit Detected*\n\n` +
                `A deposit of *$${Number(amount).toFixed(2)}* has been received.\n` +
                `Reference: \`${reference}\`\n` +
                `Time: ${new Date().toLocaleString()}`;
            }

            if (message) {
              const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: userData.telegram_id,
                  text: message,
                  parse_mode: 'Markdown'
                })
              });

              if (tgRes.ok) {
                await supabaseClient.from('notifications').update({ status: 'sent', updated_at: new Date().toISOString() }).eq('id', notif.id);
              } else {
                const errText = await tgRes.text();
                console.error(`[Sync Orders] Failed to send queued notification ${notif.id}:`, errText);
              }
            } else {
              await supabaseClient.from('notifications').update({ status: 'sent', updated_at: new Date().toISOString() }).eq('id', notif.id);
            }
          } else {
            await supabaseClient.from('notifications').update({ status: 'sent', updated_at: new Date().toISOString() }).eq('id', notif.id);
          }
        } catch (err) {
          console.error(`[Sync Orders] Error processing notification ${notif.id}:`, err);
        }
      }
    }

    if (!orders || orders.length === 0) {
        return new Response(JSON.stringify({ message: 'No orders to sync', notifications_processed: queuedNotifications?.length || 0 }), { headers: corsHeaders })
    }

    const { data: usersData } = await supabaseClient
      .from('users')
      .select('id, telegram_id, currency')
      .in('id', userIds);
    
    const userMap = new Map(usersData?.map(u => [u.id, u]) || []);
    const { data: fxRates } = await supabaseClient.from('fx_rates').select('target_currency, rate, spread_pct');
    const fxMap = new Map(fxRates?.map(fx => [fx.target_currency, fx]) || []);

    // 3. Group orders by provider
    const providerOrders = new Map<string, { provider: any, orders: any[] }>()
    
    for (const order of orders) {
      const provider = (order.services as any)?.providers || order.services?.providers
      if (!provider || !provider.api_url || !provider.api_key) {
        console.warn(`[Sync Orders] Order ${order.id} missing provider info`);
        continue
      }
      
      const providerId = String(provider.id)
      if (!providerOrders.has(providerId)) {
        providerOrders.set(providerId, { provider, orders: [] })
      }
      providerOrders.get(providerId)!.orders.push(order)
    }

    const updates = []

    // 4. Process each provider's orders
    for (const [providerId, { provider, orders: groupOrders }] of providerOrders) {
      try {
        // A. Handle Bulk Status Polling
        const statusOrders = groupOrders.filter(o => ['pending', 'processing', 'in_progress', 'refilling'].includes(o.status));
        if (statusOrders.length > 0) {
          const orderIds = statusOrders.map(o => o.provider_order_id).join(',')
          
          const payload = new URLSearchParams()
          payload.append('key', provider.api_key)
          payload.append('action', 'status')
          payload.append('orders', orderIds)

          let res = await fetch(provider.api_url, { method: 'POST', body: payload })
          let responseText = await res.text()
          
          // Fallback for v2 path-based API (/status)
          if (res.status === 404 || res.status === 405 || responseText.includes('action_not_found')) {
            try {
              const u = new URL(provider.api_url)
              if (!u.pathname.endsWith('/status')) {
                u.pathname += u.pathname.endsWith('/') ? 'status' : '/status'
              }
              const fallbackRes = await fetch(u.toString(), { method: 'POST', body: payload })
              if (fallbackRes.ok) {
                res = fallbackRes
                responseText = await res.text()
              }
            } catch (e) {
              console.error(`Status fallback failed for ${provider.api_url}:`, e)
            }
          }

          let statusData
          try {
            statusData = JSON.parse(responseText)
          } catch (e) {
            console.error(`Failed to parse status response from ${provider.api_url}:`, responseText)
            continue
          }
          
          if (statusData && !statusData.error) {
            // Handle both object and array response formats
            const getStatus = (id: string) => {
              if (Array.isArray(statusData)) {
                return statusData.find((item: any) => String(item.order) === id || String(item.id) === id);
              }
              return statusData[id];
            };

            for (const order of statusOrders) {
              const providerStatus = getStatus(order.provider_order_id)
              
              if (!providerStatus) {
                // If not found in bulk status, we should still update last_sync_at to avoid getting stuck
                await supabaseClient.from('orders').update({ last_sync_at: new Date().toISOString() }).eq('id', order.id);
                console.warn(`[Sync Orders] No status found for provider order ${order.provider_order_id} (Order ID: ${order.id})`);
                continue
              }
              
              if (providerStatus.error) {
                const lowerError = String(providerStatus.error).toLowerCase();
                const isPermanentError = lowerError.includes('not found') || lowerError.includes('missing') || lowerError.includes('invalid order');
                
                if (isPermanentError) {
                  console.error(`[Sync Orders] Permanent provider error for order ${order.id}: ${providerStatus.error}. Marking as failed.`);
                  await supabaseClient.rpc('sync_order_status', {
                    p_order_id: order.id,
                    p_new_status: 'failed',
                    p_remains: order.quantity || 0,
                    p_start_count: order.start_count || 0,
                    p_refund_amount: order.charge || 0,
                    p_refund_reason: `Provider error: ${providerStatus.error}`,
                    p_cost: 0
                  });
                } else {
                  await supabaseClient.from('orders').update({ last_sync_at: new Date().toISOString() }).eq('id', order.id);
                  console.error(`[Sync Orders] Provider error for order ${order.provider_order_id}: ${providerStatus.error}`);
                }
                continue
              }

              const rawStatus = (providerStatus.status || '').toLowerCase().replace(/\s+/g, '').replace(/_/g, '').replace(/-/g, '');
              let newStatus = order.status

              if (['completed', 'complete', 'finished', 'done', 'success', 'full', 'finish'].includes(rawStatus)) newStatus = 'completed'
              else if (['processing', 'inprogress', 'pending', 'awaiting', 'ready', 'active', 'orderplaced', 'queued', 'shipped', 'shipping'].includes(rawStatus)) {
                if (['pending', 'awaiting', 'orderplaced', 'queued'].includes(rawStatus)) newStatus = 'pending'
                else newStatus = 'processing' 
              }
              else if (['partial', 'partiallycompleted', 'partially'].includes(rawStatus)) newStatus = 'partial'
              else if (['cancelled', 'canceled', 'rejected', 'refunded', 'failed', 'error', 'fail', 'canceledbyuser', 'notfound', 'missing'].includes(rawStatus)) {
                newStatus = ['cancelled', 'canceled', 'rejected', 'canceledbyuser'].includes(rawStatus) ? 'cancelled' : 
                            rawStatus === 'refunded' ? 'refunded' : 'failed'
              } else {
                console.log(`[Sync Orders] Unknown status received from provider for order ${order.id}: ${rawStatus}`);
              }
              
              const remainsCount = providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined
              let startCount = providerStatus.start_count !== undefined ? Number(providerStatus.start_count) : 
                               providerStatus.start_at !== undefined ? Number(providerStatus.start_at) : undefined
              
              // Only update start_count if it's currently null or 0, to avoid it being reset to 0 by provider glitches
              if (order.start_count !== null && order.start_count !== 0 && (startCount === 0 || startCount === undefined)) {
                startCount = order.start_count;
              }
              
              const actualCost = providerStatus.charge !== undefined ? Number(providerStatus.charge) : undefined
              
              const statusChanged = newStatus !== order.status;
              // Only consider counts changed if they are non-zero or status changed
              const countsChanged = remainsCount !== undefined && remainsCount !== order.remaining || 
                                   startCount !== undefined && startCount !== order.start_count;
              const costChanged = actualCost !== undefined && actualCost !== order.cost;

              if (statusChanged || countsChanged || costChanged) {
                // Calculate refund amount if terminal and status changed
                let refundAmount = 0;
                if (statusChanged && ['failed', 'cancelled', 'refunded', 'partial'].includes(newStatus)) {
                  refundAmount = order.charge || 0;
                  if (newStatus === 'partial' && remainsCount !== undefined && order.quantity > 0) {
                    const unitPrice = (order.charge || 0) / order.quantity;
                    refundAmount = Math.floor(remainsCount * unitPrice * 100) / 100;
                  }
                }

                // Atomic Update and Refund
                const { error: rpcError } = await supabaseClient.rpc('sync_order_status', {
                  p_order_id: order.id,
                  p_new_status: newStatus,
                  p_remains: remainsCount,
                  p_start_count: startCount,
                  p_refund_amount: refundAmount,
                  p_refund_reason: `Auto-sync: ${newStatus}`,
                  p_cost: actualCost
                });

                if (rpcError) {
                  console.error(`RPC Error syncing order ${order.id}:`, rpcError);
                  continue;
                }
                
                updates.push({ id: order.id, status: newStatus, remains: remainsCount });
              } else {
                // If nothing changed, still update last_sync_at to prevent stuck orders
                await supabaseClient.from('orders').update({ last_sync_at: new Date().toISOString() }).eq('id', order.id);
              }

                // Fallback: Manually insert notification record if trigger is missing
                // This ensures we have a record even if the DB trigger hasn't been applied
                try {
                  await supabaseClient.from('notifications').insert({
                    user_id: order.user_id,
                    type: 'order_status',
                    payload: {
                      order_id: order.id,
                      status: newStatus,
                      service_name: order.services?.name || 'Service',
                      quantity: order.quantity,
                      charge: order.charge,
                      currency: order.currency
                    },
                    status: 'queued'
                  });
                } catch (notifErr) {
                  console.error(`Failed to manually insert notification for order ${order.id}:`, notifErr);
                }
                
                // Telegram Notification is now handled by the 'queued' processor at the end of this function
                // which picks up notifications created by the database trigger on order status change.
              }
            }
          }

        // B. Handle Refill Status Polling
        const refillOrders = groupOrders.filter(o => ['pending', 'processing'].includes(o.refill_status) || o.status === 'refilling');
        for (const order of refillOrders) {
          const refillId = order.refill_id;
          if (!refillId) continue;

          const refillPayload = new URLSearchParams()
          refillPayload.append('key', provider.api_key)
          refillPayload.append('action', 'refill_status')
          refillPayload.append('refill', String(refillId))

          const refillRes = await fetch(provider.api_url, { method: 'POST', body: refillPayload })
          const refillText = await refillRes.text()
          let refillData
          try {
            refillData = JSON.parse(refillText)
          } catch (e) {
            console.error(`Failed to parse refill status from ${provider.api_url}:`, refillText)
            continue
          }

          if (refillData && !refillData.error) {
            const rawRefillStatus = (refillData.status || '').toLowerCase();
            let newRefillStatus = order.refill_status;
            
            if (['completed', 'success'].includes(rawRefillStatus)) newRefillStatus = 'completed';
            else if (['rejected', 'failed'].includes(rawRefillStatus)) newRefillStatus = 'rejected';
            else if (['processing', 'inprogress'].includes(rawRefillStatus)) newRefillStatus = 'processing';

            if (newRefillStatus !== order.refill_status) {
              await supabaseClient.rpc('sync_refill_status', {
                p_order_id: order.id,
                p_new_refill_status: newRefillStatus
              });
            }
          }
        }

      } catch (err) {
        console.error(`Failed to sync orders for provider ${providerId}:`, err)
      }
    }

    return new Response(
      JSON.stringify({ success: true, updates }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
