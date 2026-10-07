import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // This endpoint replays provider API calls with credentials stored in the
  // `providers` table, so it must never be reachable anonymously. The gateway
  // cannot be relied on for this: the function is deployed with
  // `verify_jwt: false`, and even when JWT verification is on the publicly
  // published anon key would satisfy it. Require the service-role key instead.
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  if (
    serviceRoleKey.length === 0 ||
    authorization !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      serviceRoleKey
    );

    const { provider_order_id, provider_id } = await req.json();

    if (!provider_order_id) {
      return new Response(JSON.stringify({ error: 'provider_order_id is required' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Get provider details
    const { data: provider, error: providerError } = await supabaseClient
      .from('providers')
      .select('api_url, api_key, name')
      .eq('id', provider_id)
      .single();

    if (providerError || !provider) {
      return new Response(JSON.stringify({ error: 'Provider not found' }), { 
        status: 404, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Make the exact same API call as sync_orders
    const payload = new URLSearchParams();
    payload.append('key', provider.api_key);
    payload.append('action', 'status');
    payload.append('orders', provider_order_id);

    console.log(`[Debug] Calling ${provider.api_url} with order ${provider_order_id}`);
    
    const res = await fetch(provider.api_url, { 
      method: 'POST', 
      body: payload,
      headers: { 'User-Agent': 'BoostPilot/1.0' }
    });

    const responseText = await res.text();
    console.log(`[Debug] Raw response (${res.status}):`, responseText);

    let parsedData;
    try {
      parsedData = JSON.parse(responseText);
    } catch (e) {
      parsedData = { raw_text: responseText, parse_error: e.message };
    }

    return new Response(JSON.stringify({
      provider: provider.name,
      provider_order_id,
      http_status: res.status,
      raw_response: responseText,
      parsed_data: parsedData
    }), { 
      status: 200, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });

  } catch (error: any) {
    console.error('[Debug] Error:', error);
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
})