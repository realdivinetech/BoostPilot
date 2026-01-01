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
        service_id, 
        status, 
        refill_status,
        user_id, 
        cost, 
        charge,
        quantity, 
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
        )
      `)
      .or('status.in.(pending,processing,refilling),refill_status.in.(pending,processing)')
      .not('provider_order_id', 'is', null)
      .limit(50) // Increased batch size

    if (error) throw error
    if (!orders || orders.length === 0) {
        return new Response(JSON.stringify({ message: 'No orders to sync' }), { headers: corsHeaders })
    }

    // 2. Group orders by provider
    const providerOrders = new Map<string, { provider: any, orders: any[] }>()
    
    for (const order of orders) {
      const provider = (order.services as any)?.providers
      if (!provider || !provider.api_url || !provider.api_key) continue
      
      const providerId = provider.id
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
        const statusOrders = groupOrders.filter(o => ['pending', 'processing'].includes(o.status));
        if (statusOrders.length > 0) {
          const orderIds = statusOrders.map(o => o.provider_order_id).join(',')
          
          const payload = new URLSearchParams()
          payload.append('key', provider.api_key)
          payload.append('action', 'status')
          payload.append('orders', orderIds)

          const res = await fetch(provider.api_url, { method: 'POST', body: payload })
          const statusData = await res.json()
          
          if (statusData && !statusData.error) {
            for (const order of statusOrders) {
              const providerStatus = statusData[order.provider_order_id]
              if (!providerStatus || providerStatus.error) continue

              const rawStatus = (providerStatus.status || '').toLowerCase()
              let newStatus = order.status

              if (['completed', 'complete', 'finished'].includes(rawStatus)) newStatus = 'completed'
              else if (['processing', 'inprogress', 'in progress', 'in_progress'].includes(rawStatus)) newStatus = 'processing'
              else if (['pending'].includes(rawStatus)) newStatus = 'pending'
              else if (['partial'].includes(rawStatus)) newStatus = 'partial'
              else if (['cancelled', 'canceled', 'rejected'].includes(rawStatus)) newStatus = 'cancelled'
              else if (['refunded'].includes(rawStatus)) newStatus = 'refunded'
              else if (['failed', 'error'].includes(rawStatus)) newStatus = 'failed'
              
              if (newStatus !== order.status) {
                const remainsCount = providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined
                const startCount = providerStatus.start_count !== undefined ? Number(providerStatus.start_count) : undefined
                
                const updateData: any = { 
                  status: newStatus, 
                  delivered: remainsCount !== undefined ? (order.quantity - remainsCount) : undefined,
                  remaining: remainsCount,
                  start_count: startCount,
                  updated_at: new Date().toISOString() 
                }

                if (['completed', 'partial', 'cancelled', 'refunded', 'failed'].includes(newStatus)) {
                  updateData.completed_at = new Date().toISOString()
                }

                await supabaseClient.from('orders').update(updateData).eq('id', order.id)

                // Trigger health recalculation if status became terminal
                if (['completed', 'partial', 'cancelled', 'refunded', 'failed'].includes(newStatus)) {
                  await supabaseClient.rpc('recalculate_service_health', { p_service_id: order.service_id })
                }

                // Refund Logic
                if (['failed', 'cancelled', 'refunded', 'partial'].includes(newStatus)) {
                  let refundAmount = order.charge || order.cost || 0;
                  
                  if (newStatus === 'partial' && remainsCount !== undefined && order.quantity > 0) {
                    const unitPrice = (order.charge || order.cost || 0) / order.quantity;
                    refundAmount = Math.floor(remainsCount * unitPrice * 100) / 100;
                  }

                  if (refundAmount > 0) {
                    await supabaseClient.rpc('increment_balance', { 
                      p_user_id: order.user_id, 
                      p_amount: refundAmount 
                    });
                    
                    await supabaseClient.from('transactions').insert({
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
                        remains: remainsCount
                      }
                    });
                  }
                }
                
                // Telegram Notification
                const { data: userData } = await supabaseClient
                  .from('users')
                  .select('telegram_id, currency')
                  .eq('id', order.user_id)
                  .single();

                if (userData?.telegram_id && botToken) {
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

                  // Convert USD charge to user's display currency
                  let displayCharge = order.charge || 0;
                  let displayCurrency = 'USD';
                  const userPrefCurrency = userData.currency || 'USD';
                  
                  if (userPrefCurrency !== 'USD') {
                    const { data: fx } = await supabaseClient
                      .from('fx_rates')
                      .select('rate, spread_pct')
                      .eq('target_currency', userPrefCurrency)
                      .single();
                    if (fx) {
                      displayCharge = displayCharge * fx.rate * (1 + (fx.spread_pct / 100));
                      displayCurrency = userPrefCurrency;
                    }
                  }

                  const message = newStatus === 'completed'
                    ? `🎉 *Order Completed!*\n\n` +
                      `Your order for *${order.services.name}* is now finished.\n\n` +
                      `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
                      `🔢 Quantity: ${order.quantity}\n` +
                      `✅ Status: COMPLETED\n\n` +
                      `Thank you for choosing BoostPilot! 🚀`
                    : `🔔 *Order Update*\n\n` +
                      `Your order for *${order.services.name}* has been updated to *${newStatus.toUpperCase().replace('_', ' ')}* ${statusEmoji}\n\n` +
                      `🆔 Order ID: \`${order.id.split('-')[0]}\`\n` +
                      `🔢 Quantity: ${order.quantity}\n` +
                      `💰 Cost: ${displayCurrency} ${displayCharge.toFixed(2)}\n\n` +
                      `Check details in the Mini App!`;

                  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      chat_id: userData.telegram_id,
                      text: message,
                      parse_mode: 'Markdown'
                    })
                  });
                }
              }
            }
          }
        }

        // B. Handle Refill Status Polling
        const refillOrders = groupOrders.filter(o => ['pending', 'processing'].includes(o.refill_status) || o.status === 'refilling');
        for (const order of refillOrders) {
          // Find the last refill ID from logs or metadata
          const { data: log } = await supabaseClient
            .from('order_logs')
            .select('metadata')
            .eq('order_id', order.id)
            .eq('action', 'refill_requested')
            .order('created_at', { ascending: false })
            .limit(1)
            .single();
          
          const refillId = log?.metadata?.refill_id;
          if (!refillId) continue;

          const refillPayload = new URLSearchParams()
          refillPayload.append('key', provider.api_key)
          refillPayload.append('action', 'refill_status')
          refillPayload.append('refill', String(refillId))

          const refillRes = await fetch(provider.api_url, { method: 'POST', body: refillPayload })
          const refillData = await refillRes.json()

          if (refillData && !refillData.error) {
            const newRefillStatus = (refillData.status || '').toLowerCase();
            if (newRefillStatus !== order.refill_status) {
              await supabaseClient
                .from('orders')
                .update({ 
                  refill_status: newRefillStatus,
                  status: newRefillStatus === 'completed' ? 'completed' : order.status,
                  updated_at: new Date().toISOString() 
                })
                .eq('id', order.id)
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
