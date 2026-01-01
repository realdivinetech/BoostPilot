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

    const { order_id, action } = await req.json()

    if (!order_id || !['cancel', 'refill', 'refill_status'].includes(action)) {
      return new Response(JSON.stringify({ error: 'Invalid request' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // 1. Fetch order and provider details
    const { data: order, error: orderError } = await supabaseClient
      .from('orders')
      .select(`
        id,
        provider_order_id,
        status,
        user_id,
        services (
          providers (
            api_url,
            api_key
          )
        )
      `)
      .eq('id', order_id)
      .single()

    if (orderError || !order) {
      return new Response(JSON.stringify({ error: 'Order not found' }), { 
        status: 404, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    const provider = (order.services as any)?.providers
    if (!provider || !provider.api_url || !provider.api_key || !order.provider_order_id) {
      return new Response(JSON.stringify({ error: 'Provider configuration missing' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // 2. Execute Action
    const payload = new URLSearchParams()
    payload.append('key', provider.api_key)
    payload.append('action', action === 'refill_status' ? 'refill_status' : action)
    
    if (action === 'refill_status') {
      // For refill_status, some APIs might need the refill ID or order ID
      // Usually it's the refill ID, but we might store it in metadata
      // Let's assume order ID for now if refill ID is missing
      payload.append('refill', String(order.provider_order_id)) 
    } else {
      payload.append('order', String(order.provider_order_id))
    }

    const res = await fetch(provider.api_url, {
      method: 'POST',
      body: payload,
    })

    const data = await res.json()

    if (data.error) {
      return new Response(JSON.stringify({ error: data.error }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // 3. Update Database based on action
    const isSuccess = data.status === 'Success' || data.success === true || data.refill || data.cancel;
    
    if (isSuccess) {
      if (action === 'cancel') {
        await supabaseClient
          .from('orders')
          .update({ 
            status: 'cancelled', 
            updated_at: new Date().toISOString() 
          })
          .eq('id', order.id)
      } else if (action === 'refill') {
        const refillId = data.refill || data.id || data.refill_id;
        await supabaseClient
          .from('orders')
          .update({ 
            refill_status: 'pending',
            updated_at: new Date().toISOString() 
          })
          .eq('id', order.id)

        await supabaseClient.from('order_logs').insert({
          order_id: order.id,
          action: 'refill_requested',
          metadata: { refill_id: refillId, provider_response: data }
        })
      }
    }

    return new Response(JSON.stringify({ 
      success: isSuccess, 
      message: isSuccess ? `${action.charAt(0).toUpperCase() + action.slice(1)} request submitted` : 'Action failed',
      data 
    }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })
  }
})
