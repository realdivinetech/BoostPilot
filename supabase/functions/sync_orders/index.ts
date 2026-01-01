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

    // 1. Fetch processing orders with provider info
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select(`
        id, 
        provider_order_id, 
        service_id, 
        status, 
        user_id, 
        cost, 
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
      .in('status', ['pending', 'processing'])
      .not('provider_order_id', 'is', null)
      .limit(20) // Batch size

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

    // 3. Process each provider's orders in bulk
    for (const [providerId, { provider, orders: groupOrders }] of providerOrders) {
      try {
        const orderIds = groupOrders.map(o => o.provider_order_id).join(',')
        
        const payload = new URLSearchParams()
        payload.append('key', provider.api_key)
        payload.append('action', 'status')
        payload.append('orders', orderIds)

        const res = await fetch(provider.api_url, {
          method: 'POST',
          body: payload,
        })

        const statusData = await res.json()
        
        if (!statusData || statusData.error) {
          console.error(`Provider ${provider.name} error:`, statusData?.error)
          continue
        }

        // statusData is usually an object where keys are order IDs
        for (const order of groupOrders) {
          const providerStatus = statusData[order.provider_order_id]
          if (!providerStatus || providerStatus.error) continue

          const rawStatus = (providerStatus.status || '').toLowerCase()
          let newStatus = order.status

          // Map provider status to our enum
          if (['completed', 'complete', 'finished'].includes(rawStatus)) newStatus = 'completed'
          else if (['processing', 'inprogress', 'in progress', 'in_progress'].includes(rawStatus)) newStatus = 'processing'
          else if (['pending'].includes(rawStatus)) newStatus = 'pending'
          else if (['partial'].includes(rawStatus)) newStatus = 'partial'
          else if (['cancelled', 'canceled', 'rejected'].includes(rawStatus)) newStatus = 'cancelled'
          else if (['refunded'].includes(rawStatus)) newStatus = 'refunded'
          else if (['failed', 'error'].includes(rawStatus)) newStatus = 'failed'
          else if (['refilling', 'refill'].includes(rawStatus)) newStatus = 'refilling'
          
          if (newStatus !== order.status) {
            // Update Order
            const remainsCount = providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined
            const startCount = providerStatus.start_count !== undefined ? Number(providerStatus.start_count) : undefined
            
            const { error: updateError } = await supabaseClient
              .from('orders')
              .update({ 
                status: newStatus, 
                delivered: remainsCount !== undefined ? (order.quantity - remainsCount) : undefined,
                remaining: remainsCount,
                start_count: startCount,
                updated_at: new Date() 
              })
              .eq('id', order.id)

            if (updateError) continue

            // Handle Refund if failed, cancelled, or partial
            if (['failed', 'cancelled', 'refunded', 'partial'].includes(newStatus)) {
              let refundAmount = order.cost
              
              if (newStatus === 'partial' && remainsCount !== undefined && order.quantity > 0) {
                const unitPrice = Number(order.cost) / order.quantity
                refundAmount = Math.floor(remainsCount * unitPrice * 100) / 100
              }

              if (refundAmount > 0) {
                await supabaseClient.rpc('increment_balance', { p_user_id: order.user_id, p_amount: refundAmount })
                
                await supabaseClient.from('transactions').insert({
                  user_id: order.user_id,
                  type: 'refund',
                  amount: refundAmount,
                  currency: order.currency,
                  status: 'success',
                  metadata: { 
                    order_id: order.id, 
                    reason: `Status: ${newStatus}`,
                    remains: remainsCount,
                    original_cost: order.cost,
                    quantity: order.quantity
                  }
                })
              }
            }

            // Send Telegram Notification
            if (botToken) {
              try {
                const { data: userData } = await supabaseClient
                  .from('users')
                  .select('telegram_id')
                  .eq('id', order.user_id)
                  .single()
                
                if (userData?.telegram_id) {
                  const serviceName = order.services?.name || `Service #${order.service_id}`
                  const statusEmoji = {
                    'completed': '✅',
                    'failed': '❌',
                    'partial': '⚠️',
                    'cancelled': '🚫',
                    'refunded': '↩️',
                    'processing': '⚙️',
                    'refilling': '🔄'
                  }[newStatus] || '❓'

                  const text = newStatus === 'completed'
                    ? `🎉 **Order Completed!**\n\n` +
                      `Your order for **${serviceName}** is now finished.\n\n` +
                      `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
                      `🔢 Qty: ${order.quantity}\n` +
                      `✅ Status: COMPLETED\n\n` +
                      `Thank you for choosing BoostPilot! 🚀`
                    : `📦 **Order Status Update**\n\n` +
                      `Your order for **${serviceName}** has been updated to **${newStatus.toUpperCase()}** ${statusEmoji}\n\n` +
                      `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
                      `🔢 Qty: ${order.quantity}\n\n` +
                      `Check details in the Mini App!`

                  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      chat_id: userData.telegram_id,
                      text,
                      parse_mode: 'Markdown'
                    })
                  })

                  await supabaseClient.from('notifications').insert({
                    user_id: order.user_id,
                    type: 'order_status',
                    payload: {
                      order_id: order.id,
                      status: newStatus,
                      service_name: serviceName
                    },
                    status: 'sent'
                  })
                }
              } catch (err) {
                console.error(`Failed to notify user for order ${order.id}:`, err)
              }
            }
            
            updates.push({ id: order.id, status: newStatus })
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
