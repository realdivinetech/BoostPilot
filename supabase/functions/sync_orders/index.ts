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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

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
      .order('updated_at', { ascending: true }) // Sync oldest first
      .limit(500)

    if (error) throw error
    if (!orders || orders.length === 0) {
        return new Response(JSON.stringify({ message: 'No orders to sync' }), { headers: corsHeaders })
    }

    // 1b. Pre-fetch User Data and FX Rates for notifications
    const userIds = [...new Set(orders.map(o => o.user_id))];
    const { data: usersData } = await supabaseClient
      .from('users')
      .select('id, telegram_id, currency')
      .in('id', userIds);
    
    const userMap = new Map(usersData?.map(u => [u.id, u]) || []);
    const { data: fxRates } = await supabaseClient.from('fx_rates').select('target_currency, rate, spread_pct');
    const fxMap = new Map(fxRates?.map(fx => [fx.target_currency, fx]) || []);

    // 2. Group orders by provider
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
    const botToken = Deno.env.get('BOT_TOKEN')

    // 3. Process each provider's orders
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
            for (const order of statusOrders) {
              const providerStatus = statusData[order.provider_order_id]
              
              if (!providerStatus) {
                console.warn(`[Sync Orders] No status found for provider order ${order.provider_order_id} (Order ID: ${order.id})`);
                continue
              }
              
              if (providerStatus.error) {
                console.error(`[Sync Orders] Provider error for order ${order.provider_order_id}: ${providerStatus.error}`);
                continue
              }

              const rawStatus = (providerStatus.status || '').toLowerCase().replace(/\s+/g, '').replace(/_/g, '');
              let newStatus = order.status

              if (['completed', 'complete', 'finished', 'done', 'success', 'full', 'finish'].includes(rawStatus)) newStatus = 'completed'
              else if (['processing', 'inprogress', 'inprogress', 'pending', 'awaiting', 'ready'].includes(rawStatus)) {
                // Map both 'inprogress' and 'in_progress' to our 'processing' or 'in_progress'
                // Our DB uses 'processing' or 'in_progress'
                if (rawStatus === 'pending' || rawStatus === 'awaiting') newStatus = 'pending'
                else if (['processing', 'inprogress', 'ready'].includes(rawStatus)) {
                    // Check if our enum has 'in_progress' or 'processing'
                    // The query above uses both, but let's stick to a safe mapping
                    newStatus = 'processing' 
                }
              }
              else if (['partial', 'partiallycompleted'].includes(rawStatus)) newStatus = 'partial'
              else if (['cancelled', 'canceled', 'rejected', 'refunded', 'failed', 'error', 'fail'].includes(rawStatus)) {
                newStatus = ['cancelled', 'canceled', 'rejected'].includes(rawStatus) ? 'cancelled' : 
                            rawStatus === 'refunded' ? 'refunded' : 'failed'
              }
              
              const remainsCount = providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined
              const startCount = providerStatus.start_count !== undefined ? Number(providerStatus.start_count) : undefined
              const actualCost = providerStatus.charge !== undefined ? Number(providerStatus.charge) : undefined
              
              const statusChanged = newStatus !== order.status;
              const countsChanged = remainsCount !== order.remaining || startCount !== order.start_count;
              const costChanged = actualCost !== undefined && actualCost !== order.cost;

              if (statusChanged || countsChanged || costChanged) {
                // Calculate refund amount if terminal and status changed
                let refundAmount = 0;
                if (statusChanged && ['failed', 'cancelled', 'refunded', 'partial'].includes(newStatus)) {
                  // Charge is in user currency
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
                  p_refund_amount: refundAmount, // refundAmount is now correctly in user currency
                  p_refund_reason: `Auto-sync: ${newStatus}`
                });

                if (rpcError) {
                  console.error(`RPC Error syncing order ${order.id}:`, rpcError);
                  continue;
                }
                
                // Telegram Notification only if status actually changed
                if (statusChanged) {
                  const userData = userMap.get(order.user_id);
                  
                  // Always record in notifications table for audit/Mini App
                  const serviceName = order.services?.name || 'Service';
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
                  }[newStatus] || 'ℹ️';

                  await supabaseClient.from('notifications').insert({
                    user_id: order.user_id,
                    type: 'order_status',
                    payload: {
                      order_id: order.id,
                      status: newStatus,
                      service_name: serviceName
                    },
                    status: 'sent'
                  });

                  if (userData?.telegram_id && botToken) {
                    const displayCharge = order.charge || 0;
                    const displayCurrency = order.currency || 'USD';

                    const message = newStatus === 'completed'
                      ? `🎉 *Order Completed!*\n\n` +
                        `Your order for *${serviceName}* is now finished.\n\n` +
                        `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
                        `🔢 Quantity: ${order.quantity}\n` +
                        `✅ Status: COMPLETED\n\n` +
                        `Thank you for choosing BoostPilot! 🚀`
                      : `🔔 *Order Update*\n\n` +
                        `Your order for *${serviceName}* has been updated to *${newStatus.toUpperCase().replace('_', ' ')}* ${statusEmoji}\n\n` +
                        `🆔 Order ID: \`${order.id.split('-')[0]}\`\n` +
                        `🔢 Quantity: ${order.quantity}\n` +
                        `💰 Cost: ${displayCurrency} ${displayCharge.toFixed(2)}\n\n` +
                        `Check details in the Mini App!`;

                    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        chat_id: userData.telegram_id,
                        text: message,
                        parse_mode: 'Markdown'
                      })
                    });
                    
                    if (!tgRes.ok) {
                      const errText = await tgRes.text();
                      console.error(`[Sync Orders] Telegram Notify Failed for user ${userData.telegram_id}:`, errText);
                    } else {
                      console.log(`[Sync Orders] Telegram Notify Sent to user ${userData.telegram_id} for order ${order.id}`);
                    }
                  } else {
                    console.warn(`[Sync Orders] Skipping Telegram notify for order ${order.id}: Missing ${!userData?.telegram_id ? 'telegram_id' : 'botToken'}`);
                  }
                }
              }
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
