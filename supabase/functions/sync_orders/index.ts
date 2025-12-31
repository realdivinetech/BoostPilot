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

    // 1. Fetch processing orders
    const { data: orders, error } = await supabaseClient
      .from('orders')
      .select('id, provider_order_id, service_id, status, user_id, cost, quantity, currency, services(name)')
      .eq('status', 'processing')
      .limit(50) // Batch size

    if (error) throw error
    if (!orders || orders.length === 0) {
        return new Response(JSON.stringify({ message: 'No orders to sync' }), { headers: corsHeaders })
    }

    const updates = []
    const botToken = Deno.env.get('BOT_TOKEN')

    // 2. Iterate and check status (Mock Provider)
    for (const order of orders) {
        // Mock Provider Check
        // In reality: const res = await fetch(`provider_api/status/${order.provider_order_id}`)
        
        // Randomly complete orders for demo
        const rand = Math.random()
        let newStatus = 'processing'
        
        if (rand > 0.8) newStatus = 'complete'
        else if (rand < 0.05) newStatus = 'failed' // 5% fail rate
        
        if (newStatus !== 'processing') {
             // Update Order
             await supabaseClient
                .from('orders')
                .update({ status: newStatus, updated_at: new Date() })
                .eq('id', order.id)

             // Handle Refund if failed
             if (newStatus === 'failed') {
                 // Refund User
                 await supabaseClient.rpc('increment_balance', { p_user_id: order.user_id, p_amount: order.cost })
                 
                 await supabaseClient.from('transactions').insert({
                     user_id: order.user_id,
                     type: 'refund',
                     amount: order.cost,
                     currency: order.currency,
                     status: 'success',
                     metadata: { order_id: order.id, reason: 'Provider failed' }
                 })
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
                         const serviceName = (order.services as any)?.name || `Service #${order.service_id}`
                         const statusEmoji = {
                            'complete': '✅',
                            'failed': '❌',
                            'partial': '⚠️',
                            'cancelled': '🚫',
                            'refunded': '↩️'
                         }[newStatus] || '❓'

                         const text = `📦 **Order Status Update**\n\n` +
                                     `🆔 ID: \`${order.id.split('-')[0]}\`\n` +
                                     `🛒 Service: ${serviceName}\n` +
                                     `Status: ${statusEmoji} ${newStatus.toUpperCase()}\n\n` +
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
                     }
                 } catch (err) {
                     console.error(`Failed to notify user for order ${order.id}:`, err)
                 }
             }
             
             updates.push({ id: order.id, status: newStatus })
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
