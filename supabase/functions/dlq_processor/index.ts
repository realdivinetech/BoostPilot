import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  // This function re-places failed provider orders and can issue REFUNDS, so it
  // must never be reachable anonymously. Require the service-role bearer.
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authorization = req.headers.get("authorization") ?? "";
  if (
    serviceRoleKey.length === 0 ||
    authorization !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    // 1. Scan for "pending" orders that might have failed provider placement
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString()
    const { data: pendingOrders } = await supabase
      .from("orders")
      .select(`
        *,
        services (
          *,
          providers (*)
        )
      `)
      .eq("status", "pending")
      .lt("created_at", fiveMinutesAgo)
      .limit(20)

    const retried: string[] = []

    for (const order of pendingOrders ?? []) {
      try {
        const service = order.services as any
        const provider = service?.providers
        
        if (!provider || !provider.api_url || !provider.api_key) {
          // No provider info, mark as failed
          await supabase.rpc('sync_order_status', {
            p_order_id: order.id,
            p_new_status: 'failed',
            p_remains: order.quantity,
            p_start_count: 0,
            p_refund_amount: order.charge,
            p_refund_reason: 'DLQ: Missing provider configuration'
          });
          continue;
        }

        // Attempt Provider Placement
        const payload = new URLSearchParams();
        payload.append('key', provider.api_key);
        payload.append('action', 'add');
        payload.append('service', service.provider_service_id);
        if (order.link) payload.append('link', order.link);
        payload.append('quantity', String(order.quantity));
        
        if (order.drip) {
          if (order.drip.runs) payload.append('runs', String(order.drip.runs));
          if (order.drip.interval) payload.append('interval', String(order.drip.interval));
        }

        if (order.details && typeof order.details === 'object') {
          for (const [key, value] of Object.entries(order.details)) {
            if (value !== undefined && value !== null) {
              payload.append(key, String(value));
            }
          }
        }

        const res = await fetch(provider.api_url, { method: 'POST', body: payload });
        const providerResponse = await res.json();

        if (providerResponse.order || providerResponse.id) {
          const providerOrderId = providerResponse.order || providerResponse.id;
          await supabase.from('orders').update({
            provider_order_id: providerOrderId,
            status: 'processing',
            updated_at: new Date().toISOString()
          }).eq('id', order.id);
          
          retried.push(order.id);
        } else {
          // Still failing at provider, could be a permanent error
          // For now, let's keep it pending or mark as failed if it's too old (e.g. 1 hour)
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
          if (order.created_at < oneHourAgo) {
            await supabase.rpc('sync_order_status', {
              p_order_id: order.id,
              p_new_status: 'failed',
              p_remains: order.quantity,
              p_start_count: 0,
              p_refund_amount: order.charge,
              p_refund_reason: `DLQ: Provider placement failed repeatedly: ${providerResponse.error || 'Unknown error'}`
            });
          }
        }

      } catch (e) {
        console.error(`DLQ Error for order ${order.id}:`, e);
      }
    }

    return new Response(JSON.stringify({ success: true, retried }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error instanceof Error ? error.message : String(error) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    })
  }
})

