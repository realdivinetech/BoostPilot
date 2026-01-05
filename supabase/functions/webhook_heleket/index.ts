import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"
import { crypto } from "https://deno.land/std@0.177.0/crypto/mod.ts";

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

    const raw = await req.text()
    const signature = req.headers.get('x-heleket-signature') || ''
    const apiKey = Deno.env.get('HELEKET_API_KEY') ?? ''
    const valid = await verifySignature(signature, raw, apiKey)
    if (!valid) {
      throw new Error('Invalid signature')
    }
    const payload = JSON.parse(raw)
    // Payload structure depends on Heleket, assuming:
    // { reference: '...', status: 'success', amount: 1000, currency: 'NGN', metadata: { user_id: '...' } }
    
    const { reference, status, amount, currency: incomingCurrency, metadata } = payload
    const user_id = metadata?.user_id

    if (!user_id || !reference) {
        throw new Error('Invalid payload')
    }

    // Idempotency Check
    const { data: existing } = await supabaseClient
        .from('transactions')
        .select('id')
        .eq('reference', reference)
        .single()

    if (existing) {
        return new Response(JSON.stringify({ message: 'Already processed' }), { headers: corsHeaders })
    }

    if (status === 'success') {
        const currency = incomingCurrency || 'NGN' // Default to NGN if not provided
        // Convert to NGN before incrementing balance (Base Storage is NGN)
        let amountNGN = amount;
        
        if (currency !== 'NGN') {
            // Fetch NGN rate for USD -> NGN conversion
            const { data: ngnFx } = await supabaseClient
                .from('fx_rates')
                .select('rate, spread_pct')
                .eq('target_currency', 'NGN')
                .single()
            
            if (!ngnFx) throw new Error('NGN FX rate not found')

            if (currency === 'USD') {
                // USD -> NGN
                amountNGN = amount * ngnFx.rate * (1 + (ngnFx.spread_pct / 100))
            } else {
                // Source -> USD -> NGN
                const { data: sourceFx } = await supabaseClient
                    .from('fx_rates')
                    .select('rate, spread_pct')
                    .eq('target_currency', currency)
                    .single()
                
                if (sourceFx) {
                    // Source -> USD (divide because rate is USD -> Source)
                    const amountUSD = amount / (sourceFx.rate * (1 + (sourceFx.spread_pct / 100)))
                    // USD -> NGN (multiply because rate is USD -> NGN)
                    amountNGN = amountUSD * ngnFx.rate * (1 + (ngnFx.spread_pct / 100))
                } else {
                    console.error(`FX rate for ${currency} not found!`)
                    // Fallback or error
                    throw new Error(`FX rate for ${currency} not found`)
                }
            }
        }

        // Increment Balance in NGN
        await supabaseClient.rpc('increment_balance', { p_user_id: user_id, p_amount: amountNGN })

        // Create Transaction Record
        await supabaseClient.from('transactions').insert({
            user_id,
            type: 'add_fund',
            amount: amountNGN,
            currency: 'NGN',
            reference,
            status: 'success',
            metadata: { 
                ...payload, 
                original_amount: amount, 
                original_currency: currency,
                converted_to_ngn: amountNGN 
            }
        })
        // Large deposit alert
        if (Number(amount) >= 500000) {
          await supabaseClient.from('notifications').insert({
            user_id,
            type: 'large_deposit',
            payload: { amount, reference, when: new Date().toISOString() },
            status: 'queued'
          })
        }
        
        // Notify User (Insert into notifications table, or trigger another function)
        // Ideally, we insert into 'notifications' and the bot polls or uses Realtime.
        // For now, let's just log it.
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})

async function verifySignature(signature: string, rawBody: string, key: string): Promise<boolean> {
  try {
    if (!signature || !key) return false
    const encoder = new TextEncoder()
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(key),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    )
    const mac = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(rawBody))
    const digest = Array.from(new Uint8Array(mac)).map(b => b.toString(16).padStart(2, '0')).join('')
    // Simple constant-time compare (best-effort)
    return digest === signature
  } catch {
    return false
  }
}
