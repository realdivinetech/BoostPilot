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
      .select('id, provider_order_id, service_id, status, user_id, cost, quantity, currency')
      .eq('status', 'processing')
      .limit(50) // Batch size

    if (error) throw error
    if (!orders || orders.length === 0) {
        return new Response(JSON.stringify({ message: 'No orders to sync' }), { headers: corsHeaders })
    }

    const updates = []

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
