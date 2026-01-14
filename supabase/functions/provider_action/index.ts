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
    // 0. Auth Check
    const authHeader = req.headers.get('x-bot-key');
    const internalKey = Deno.env.get('BOT_INTERNAL_KEY');
    
    if (!authHeader || authHeader !== internalKey) {
      console.error('[Provider Action] Auth failed:', { hasHeader: !!authHeader, hasKey: !!internalKey });
      return new Response(JSON.stringify({ 
        error: 'Unauthorized: BOT_INTERNAL_KEY mismatch or missing in Supabase secrets' 
      }), { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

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
        refill_id,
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

    // 2. Execute Action with Retry Logic
    const payload = new URLSearchParams()
    payload.append('key', provider.api_key)
    
    if (action === 'refill_status') {
      payload.append('action', 'refill_status')
      payload.append('refill', String(order.refill_id || order.provider_order_id)) 
    } else {
      payload.append('action', action)
      payload.append('order', String(order.provider_order_id))
      // Some v2 APIs expect 'orders' (plural) for cancel even if it's just one
      if (action === 'cancel') {
        payload.append('orders', String(order.provider_order_id))
      }
    }

    let attempts = 0;
    let res;
    let data;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      try {
        res = await fetch(provider.api_url, {
          method: 'POST',
          body: payload,
        })
        const text = await res.text()
        
        // If 404/405 or action_not_found, try fallback URL
        if (res.status === 404 || res.status === 405 || text.includes('action_not_found')) {
            try {
                const u = new URL(provider.api_url)
                const fallbackPath = action === 'refill_status' ? '/refill_status' : `/${action}`
                if (!u.pathname.endsWith(fallbackPath)) {
                    u.pathname += u.pathname.endsWith('/') ? fallbackPath.slice(1) : fallbackPath
                }
                const fallbackRes = await fetch(u.toString(), { method: 'POST', body: payload })
                if (fallbackRes.ok) {
                    data = await fallbackRes.json()
                    break
                }
            } catch (err) {
                console.error('Fallback attempt failed:', err)
            }
        }

        data = JSON.parse(text)
        break;
      } catch (e) {
        attempts++;
        if (attempts === maxAttempts) throw e;
        await new Promise(r => setTimeout(r, 1000 * attempts));
      }
    }

    // 3. Update Database based on action
    const isArray = Array.isArray(data);
    const firstItem = isArray ? data[0] : data;
    
    const isSuccess = firstItem.status === 'Success' || 
                      firstItem.success === true || 
                      firstItem.ok === true || 
                      firstItem.ok === 'true' ||
                      firstItem.refill || 
                      firstItem.cancel || 
                      (action === 'cancel' && (firstItem.status === '1' || firstItem.result === 'success' || (isArray && firstItem.order))) ||
                      (action === 'refill' && (firstItem.status === '1' || firstItem.result === 'success' || firstItem.refill_id));

    if (!isSuccess) {
      const providerError = (firstItem && (firstItem.error || firstItem.message || firstItem.status)) || data.error || 'Action failed';
      return new Response(JSON.stringify({ 
        success: false,
        error: providerError,
        data 
      }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    if (isSuccess) {
      if (action === 'cancel') {
        // Use sync_order_status RPC to handle refund atomically
        const { error: rpcError } = await supabaseClient.rpc('sync_order_status', {
          p_order_id: order.id,
          p_new_status: 'cancelled',
          p_remains: null,
          p_start_count: null,
          p_refund_amount: order.charge || 0, // Full refund for cancellation
          p_refund_reason: 'User cancelled order'
        });

        if (rpcError) {
          console.error('[Provider Action] RPC Error for cancel:', rpcError);
          // Fallback to manual update if RPC fails
          await supabaseClient
            .from('orders')
            .update({ 
              status: 'cancelled', 
              updated_at: new Date().toISOString() 
            })
            .eq('id', order.id);
        }

        // Send Cancellation Notification
        try {
          const botToken = Deno.env.get('BOT_TOKEN');
          const { data: userData } = await supabaseClient.from('users').select('telegram_id').eq('id', order.user_id).single();
          if (botToken && userData?.telegram_id) {
            const serviceName = (order.services as any)?.name || 'Service';
            const message = `🚫 *Order Cancelled*\n\n` +
              `Your order for *${serviceName}* has been cancelled.\n\n` +
              `🆔 Order ID: \`${order.id.split('-')[0]}\`\n` +
              `💰 Status: CANCELLED & REFUNDED\n\n` +
              `The funds have been returned to your balance.`;

            fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: userData.telegram_id,
                text: message,
                parse_mode: 'Markdown'
              })
            }).catch(err => console.error('[Provider Action] Cancel notify failed:', err));
          }
        } catch (err) {
          console.error('[Provider Action] Notification error:', err);
        }
      } else if (action === 'refill') {
        const refillId = firstItem.refill || firstItem.refill_id || firstItem.id;
        await supabaseClient
          .from('orders')
          .update({ 
            refill_id: refillId ? String(refillId) : null,
            refill_status: 'pending',
            updated_at: new Date().toISOString() 
          })
          .eq('id', order.id)

        await supabaseClient.from('order_logs').insert({
          order_id: order.id,
          action: 'refill_requested',
          metadata: { refill_id: refillId, provider_response: data }
        })
      } else if (action === 'refill_status') {
        const rawRefillStatus = (data.status || '').toLowerCase();
        let newRefillStatus = 'pending';
        if (['completed', 'success'].includes(rawRefillStatus)) newRefillStatus = 'completed';
        else if (['rejected', 'failed'].includes(rawRefillStatus)) newRefillStatus = 'rejected';
        
        await supabaseClient.rpc('sync_refill_status', {
          p_order_id: order.id,
          p_new_refill_status: newRefillStatus
        });
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      message: `${action.charAt(0).toUpperCase() + action.slice(1)} request submitted`,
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
