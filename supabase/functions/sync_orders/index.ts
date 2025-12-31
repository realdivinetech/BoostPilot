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

    const updates = []
    const botToken = Deno.env.get('BOT_TOKEN')

    // 2. Iterate and check status
    for (const order of orders) {
        const service = order.services as any
        const provider = service?.providers

        if (!provider || !provider.api_url || !provider.api_key) {
            continue
        }

        try {
            // Standard SMM Panel API Status Check
            const payload = new URLSearchParams()
            payload.append('key', provider.api_key)
            payload.append('action', 'status')
            payload.append('order', String(order.provider_order_id))

            const res = await fetch(provider.api_url, {
                method: 'POST',
                body: payload,
            })

            const providerStatus = await res.json()
            
            if (!providerStatus || providerStatus.error) {
                continue
            }

            const rawStatus = (providerStatus.status || '').toLowerCase()
            let newStatus = order.status

            // Map provider status to our enum
            if (['completed', 'complete'].includes(rawStatus)) newStatus = 'complete'
            else if (['processing', 'inprogress', 'in progress', 'pending'].includes(rawStatus)) {
                newStatus = rawStatus === 'pending' ? 'pending' : 'processing'
            }
            else if (['partial'].includes(rawStatus)) newStatus = 'partial'
            else if (['cancelled', 'canceled'].includes(rawStatus)) newStatus = 'cancelled'
            else if (['refunded'].includes(rawStatus)) newStatus = 'refunded'
            else if (['failed', 'error'].includes(rawStatus)) newStatus = 'failed'
            
            if (newStatus !== order.status) {
                 // Update Order
                 const remainsCount = providerStatus.remains !== undefined ? Number(providerStatus.remains) : undefined;
                 const { error: updateError } = await supabaseClient
                    .from('orders')
                    .update({ 
                        status: newStatus, 
                        delivered: remainsCount !== undefined ? (order.quantity - remainsCount) : undefined,
                        remaining: remainsCount,
                        updated_at: new Date() 
                    })
                    .eq('id', order.id)

                 if (updateError) continue;

                 // Handle Refund if failed, cancelled, or partial
                 if (['failed', 'cancelled', 'refunded', 'partial'].includes(newStatus)) {
                     let refundAmount = order.cost;
                     
                     // If partial, calculate refund based on remaining items
                     if (newStatus === 'partial' && remainsCount !== undefined && order.quantity > 0) {
                         const unitPrice = Number(order.cost) / order.quantity;
                         refundAmount = Math.floor(remainsCount * unitPrice * 100) / 100; // Round down to 2 decimals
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
                             const serviceName = service?.name || `Service #${order.service_id}`
                             const statusEmoji = {
                                'complete': '✅',
                                'failed': '❌',
                                'partial': '⚠️',
                                'cancelled': '🚫',
                                'refunded': '↩️',
                                'processing': '⚙️'
                             }[newStatus] || '❓'

                             const text = newStatus === 'complete'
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

                             // Also insert into notifications table for history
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
        } catch (err) {
            console.error(`Failed to sync order ${order.id}:`, err)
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
