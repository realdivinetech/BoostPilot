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
        // Mock Ping
        // const start = Date.now()
        // await fetch(provider.api_url)
        // const latency = Date.now() - start
        
        // Mock result
        const isUp = Math.random() > 0.1
        const latency = Math.floor(Math.random() * 500)
        
        const status = isUp ? 'active' : 'down'
        
        await supabaseClient
            .from('providers')
            .update({ 
                status: status, 
                latency_ms: latency,
                // error_rate: ... (would calculate from logs)
            })
            .eq('id', provider.id)
            
        results.push({ id: provider.id, status, latency })
        
        // Alert if down (Insert into notifications or call Telegram API directly)
        if (status === 'down') {
            // Alert Admin logic here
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
