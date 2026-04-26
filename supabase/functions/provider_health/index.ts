import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req: Request) => {
  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('authorization') || ''
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7) : ''
    if (!token) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 })
    }
    const { data: userData, error: userErr } = await supabaseClient.auth.getUser(token as any)
    if (userErr || !userData?.user?.email) {
      return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 })
    }
    const email = String(userData.user.email).toLowerCase()
    const { data: roleRec } = await supabaseClient.from('admin_roles').select('role').eq('email', email).maybeSingle()
    if (!roleRec?.role) {
      return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 })
    }

    // Fetch Providers
    const { data: providers } = await supabaseClient.from('providers').select('*')
    
    if (!providers) return new Response(JSON.stringify({message: "No providers"}), { headers: corsHeaders })

    const results = []

    for (const provider of providers) {
        let isUp = false;
        let latency = 0;
        let status = 'down';

        try {
            const start = Date.now();
            // Use a short timeout for the health check
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

            const res = await fetch(provider.api_url, { 
                method: 'HEAD', // HEAD is lighter than GET
                signal: controller.signal 
            }).catch(async () => {
                // Some APIs might block HEAD, try a small POST
                const payload = new URLSearchParams();
                payload.append('key', provider.api_key || '');
                payload.append('action', 'services');
                return await fetch(provider.api_url, { 
                    method: 'POST', 
                    body: payload,
                    signal: controller.signal
                });
            });
            
            clearTimeout(timeoutId);
            
            latency = Date.now() - start;
            isUp = res.status >= 200 && res.status < 500; // Any non-5xx is generally "up"
            status = isUp ? 'active' : 'down';

        } catch (e) {
            console.error(`Health check failed for ${provider.name}:`, e.message);
            status = 'down';
        }
        
        await supabaseClient
            .from('providers')
            .update({ 
                status: status, 
                latency_ms: latency,
                updated_at: new Date()
            })
            .eq('id', provider.id);
            
        results.push({ id: provider.id, name: provider.name, status, latency });
        
        // Alert Admin if provider just went down and it's not intentional
        if (status === 'down' && provider.status !== 'down' && !provider.is_intentionally_down) {
            await supabaseClient.from('notifications').insert({
                type: 'provider_down',
                payload: { provider_id: provider.id, name: provider.name, latency },
                status: 'queued'
            });
        }
    }

    return new Response(
      JSON.stringify({ success: true, results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : String(error) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
