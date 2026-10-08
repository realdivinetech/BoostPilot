import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function tryJson(res: Response) {
  try {
    return await res.json()
  } catch {
    const text = await res.text()
    try {
      return JSON.parse(text)
    } catch {
      return { raw: text }
    }
  }
}

async function getBalance(apiUrl: string, apiKey: string) {
  const body = new URLSearchParams()
  body.append('key', apiKey)
  body.append('action', 'balance')
  
  try {
    const res = await fetch(apiUrl, { method: 'POST', body })
    const data = await tryJson(res)
    const balance = Number(data?.balance ?? data?.funds ?? 0)
    const currency = String(data?.currency ?? 'USD')
    if (!isNaN(balance)) return { balance, currency }
  } catch (e) {
    console.error(`Error fetching balance (POST) from ${apiUrl}:`, e)
  }

  // Fallback: Try /balance endpoint or GET
  try {
    const u = new URL(apiUrl)
    if (!u.pathname.endsWith('/balance')) {
        u.pathname += u.pathname.endsWith('/') ? 'balance' : '/balance'
    }
    u.searchParams.set('key', apiKey)
    const res = await fetch(u.toString(), { method: 'GET' })
    const data = await tryJson(res)
    const balance = Number(data?.balance ?? data?.funds ?? 0)
    const currency = String(data?.currency ?? 'USD')
    if (!isNaN(balance)) return { balance, currency }
  } catch (e) {
    console.error(`Error fetching balance (Fallback/GET) from ${apiUrl}:`, e)
  }
  
  return null
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // This function reads provider API credentials and balances — do not let it
  // be called anonymously. The gateway cannot be relied on for this, so require
  // the service-role bearer, which is exactly what the pg_cron scheduler sends.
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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 1. Fetch all providers
    const { data: providers, error: provError } = await supabaseClient
      .from('providers')
      .select('id, name, api_url, api_key')

    if (provError) throw provError
    if (!providers || providers.length === 0) {
      return new Response(JSON.stringify({ message: 'No providers found' }), { headers: corsHeaders })
    }

    let totalUpdated = 0

    for (const provider of providers) {
      try {
        console.log(`Syncing balance for: ${provider.name}`)
        const balanceData = await getBalance(provider.api_url, provider.api_key)
        
        if (!balanceData) continue

        // Update provider table with latest balance
        const { error: upErr } = await supabaseClient
          .from('providers')
          .update({
            balance: balanceData.balance,
            balance_currency: balanceData.currency,
            updated_at: new Date().toISOString()
          })
          .eq('id', provider.id)

        if (upErr) {
          console.error(`Failed to update balance for ${provider.name}:`, upErr)
        } else {
          // Log to provider_balances table for history
          await supabaseClient.from('provider_balances').insert({
            provider_id: provider.id,
            balance: balanceData.balance,
            currency: balanceData.currency
          })
          
          totalUpdated++
          console.log(`Updated balance for ${provider.name}: ${balanceData.balance} ${balanceData.currency}`)
        }
      } catch (err) {
        console.error(`Error syncing balance for provider ${provider.name}:`, err)
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      updated: totalUpdated,
      providers: providers.length
    }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })

  } catch (error: any) {
    console.error('Balance sync error:', error)
    return new Response(JSON.stringify({ error: error.message }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500 
    })
  }
})
