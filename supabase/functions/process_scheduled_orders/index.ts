import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  console.log('[Scheduled Orders] Processing due orders...');
  
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // This endpoint places PRE-PAID scheduled orders with the provider and can
  // mark orders failed, so it must never be reachable anonymously. The gateway
  // cannot be relied on for this (the function may be deployed with
  // verify_jwt: false, and even with JWT verification the public anon key would
  // satisfy it). Require the service-role key, which is exactly the bearer the
  // pg_cron scheduler sends.
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  if (
    serviceRoleKey.length === 0 ||
    authorization !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set');
    }

    const supabaseClient = createClient(supabaseUrl, supabaseKey);
    const now = new Date().toISOString();

    // 1. Find all pending orders that are scheduled to run now
    const { data: dueOrders, error: fetchError } = await supabaseClient
      .from('orders')
      .select('id, user_id, service_id, link, quantity, start_count, remaining, charge, charge_usd, currency, details, drip, services(*, providers(*))')
      .eq('status', 'pending')
      .not('schedule_at', 'is', null)
      .lte('schedule_at', now)
      .limit(100);

    if (fetchError) {
      throw fetchError;
    }

    if (!dueOrders || dueOrders.length === 0) {
      console.log('[Scheduled Orders] No orders due at this time');
      return new Response(JSON.stringify({ 
        success: true, 
        message: 'No orders due',
        processed: 0 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    console.log(`[Scheduled Orders] Found ${dueOrders.length} orders due for processing`);

    let processedCount = 0;
    let failedCount = 0;

    // A scheduled order was already paid at creation time, so a failure to place
    // it must never leave the money with us. Route every failure through the
    // canonical sync_order_status refund path (balance + ledger + spend floor),
    // which also flips the order to 'failed' atomically.
    const refundAndFail = async (order: any, reason: string) => {
      const { error: rpcError } = await supabaseClient.rpc('sync_order_status', {
        p_order_id: order.id,
        p_new_status: 'failed',
        p_remains: 0,
        p_start_count: order.start_count ?? order.quantity,
        p_refund_amount: Number(order.charge || 0),
        p_refund_reason: reason,
        p_cost: null,
        p_is_manual_override: false
      });
      if (rpcError) {
        console.error(`[Scheduled Orders] Failed to refund order ${order.id}:`, rpcError);
      }
    };

    for (const order of dueOrders) {
      try {
        const service = order.services;
        const provider = service?.providers;

        if (!service || !provider) {
          console.warn(`[Scheduled Orders] Order ${order.id} has invalid service/provider, refunding and marking as failed`);

          await refundAndFail(order, 'Scheduled order: invalid service or provider');

          failedCount++;
          continue;
        }

        const apiUrl = provider.api_url;
        const apiKey = provider.api_key;

        if (!apiUrl || !apiKey) {
          console.warn(`[Scheduled Orders] Order ${order.id} provider missing API credentials, refunding and marking as failed`);

          await refundAndFail(order, 'Scheduled order: provider missing API credentials');

          failedCount++;
          continue;
        }

        console.log(`[Scheduled Orders] Processing order ${order.id}...`);

        // 2. Prepare provider payload
        const payload = new URLSearchParams();
        payload.append('key', apiKey);
        payload.append('action', 'add');
        payload.append('service', service.provider_service_id);
        if (order.link) payload.append('link', order.link);
        payload.append('quantity', order.quantity.toString());

        if (order.details && typeof order.details === 'object') {
          for (const [key, value] of Object.entries(order.details)) {
            if (value !== undefined && value !== null && !['link', 'quantity'].includes(key)) {
              payload.append(key, value.toString());
            }
          }
        }

        // 3. Send to provider
        const res = await fetch(apiUrl, {
          method: 'POST',
          body: payload,
          headers: { 'User-Agent': 'BoostPilot/1.0' },
          signal: AbortSignal.timeout(30000)
        });

        let responseText = await res.text();
        console.log(`[Scheduled Orders] Provider response for order ${order.id} (${res.status}):`, responseText);

        let providerResponse;
        try {
          providerResponse = JSON.parse(responseText);
        } catch {
          if (responseText && responseText.length < 50 && /^\d+$/.test(responseText.trim())) {
            providerResponse = { order: responseText.trim() };
          } else {
            throw new Error(`Invalid provider response: ${responseText.substring(0, 100)}`);
          }
        }

        const providerOrderId = String(providerResponse.order || providerResponse.order_id || providerResponse.id);

        if (!providerOrderId) {
          throw new Error(`No order ID in provider response`);
        }

        // 4. Update order to processing
        const { error: updateError } = await supabaseClient
          .from('orders')
          .update({
            status: 'processing',
            provider_order_id: providerOrderId,
            updated_at: new Date().toISOString()
          })
          .eq('id', order.id);

        if (updateError) {
          console.error(`[Scheduled Orders] Failed to update order ${order.id}:`, updateError);
          failedCount++;
          continue;
        }

        // 5. Log provider activity
        try {
          await supabaseClient.from('private.provider_logs').insert({
            provider_id: provider.id,
            order_id: order.id,
            request: { url: apiUrl, params: Object.fromEntries(payload) },
            response: providerResponse,
            status_code: res.status
          });
        } catch (logErr) {
          console.error(`[Scheduled Orders] Failed to log provider activity for order ${order.id}:`, logErr);
        }

        // 6. Create notification
        try {
          await supabaseClient.from('notifications').insert({
            user_id: order.user_id,
            type: 'order_status',
            payload: {
              order_id: order.id,
              status: 'processing',
              service_name: service.name || 'Service',
              quantity: order.quantity,
              charge: order.charge,
              currency: order.currency || 'USD',
              scheduled_run: order.drip?.run_number || 1
            },
            status: 'queued'
          });
        } catch (notifErr) {
          console.error(`[Scheduled Orders] Failed to insert notification for order ${order.id}:`, notifErr);
        }

        processedCount++;
        console.log(`[Scheduled Orders] Successfully processed order ${order.id}`);

      } catch (error) {
        console.error(`[Scheduled Orders] Error processing order ${dueOrders.indexOf(order)}:`, error);
        failedCount++;

        // Mark order as failed AND refund (money was already debited at creation)
        try {
          const reason = error instanceof Error ? error.message : String(error);
          await refundAndFail(order, `Scheduled order: provider placement failed (${reason})`);
        } catch (err) {
          console.error(`[Scheduled Orders] Failed to refund order ${order.id}:`, err);
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      message: `Processed ${processedCount}/${dueOrders.length} orders`,
      processed: processedCount,
      failed: failedCount
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('[Scheduled Orders] Error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
  }
});
