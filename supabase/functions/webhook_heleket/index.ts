import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7"
import { encode as base64Encode } from "https://deno.land/std@0.177.0/encoding/base64.ts";
import md5JS from "https://esm.sh/md5";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Use pure JS implementation of MD5 for better compatibility
async function md5(text: string): Promise<string> {
  return md5JS(text);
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

    // 1. IP Whitelist Check (31.133.220.8)
    const clientIp = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || '';
    const HELEKET_IP = '31.133.220.8';
    
    // In local development or if behind multiple proxies, we might need more flexible checking,
    // but for production this is the recommended security measure.
    if (clientIp && !clientIp.includes(HELEKET_IP) && Deno.env.get('ENVIRONMENT') === 'production') {
      console.warn(`Blocked request from unauthorized IP: ${clientIp}`);
      return new Response(JSON.stringify({ error: 'Unauthorized IP' }), { status: 403, headers: corsHeaders });
    }

    const raw = await req.text()
    const payload = JSON.parse(raw)
    const signature = payload.sign || req.headers.get('sign') || req.headers.get('x-heleket-signature') || ''
    const apiKey = Deno.env.get('HELEKET_API_KEY') ?? ''
    
    if (!signature) {
      console.error('[Webhook] Missing signature in request');
      throw new Error('Missing signature');
    }
    
    if (!apiKey) {
      console.error('[Webhook] HELEKET_API_KEY not configured');
      return new Response(JSON.stringify({ error: 'Server configuration error' }), { status: 500, headers: corsHeaders });
    }
    
    // Heleket signature algorithm from docs:
    // 1. Remove 'sign' from payload
    // 2. JSON encode (compact, no spaces, escaped slashes)
    // 3. Base64 encode
    // 4. MD5(Base64 + API_KEY)
    
    const payloadToSign = { ...payload };
    delete payloadToSign.sign;

    // IMPORTANT: Heleket uses escaped slashes: / becomes \/
    const compactJson = JSON.stringify(payloadToSign).replace(/\//g, '\\/');
    const b64Text = base64Encode(new TextEncoder().encode(compactJson));
    const expectedSign = await md5(b64Text + apiKey);

    // CRITICAL: Do NOT accept any fallback - only exact match
    if (signature.toLowerCase() !== expectedSign.toLowerCase()) {
      console.error('[Webhook] Signature verification failed!', {
        reference: payload.order_id || payload.reference || payload.uuid,
        received: signature.slice(0, 8) + '...',
        expected: expectedSign.slice(0, 8) + '...',
        payload: compactJson.slice(0, 100) + '...'
      });
      
      // Log the full details for debugging (securely)
      console.error('[Webhook] Full signature mismatch details:', {
        receivedSignature: signature,
        expectedSignature: expectedSign,
        base64Payload: b64Text,
        compactJson: compactJson
      });
      
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Invalid signature',
        code: 'SIGNATURE_MISMATCH'
      }), { status: 403, headers: corsHeaders });
    }

    console.log('[Webhook] Signature verified successfully for order:', payload.order_id || payload.reference);

    const reference = payload.order_id || payload.reference || payload.uuid;
    const heleketStatus = payload.status;
    const isFinal = payload.is_final;
    
    // Heleket uses payment_amount_usd for the actual USD value paid
    const amountUSD = parseFloat(payload.payment_amount_usd || payload.amount);
    const currency = payload.currency || 'USD';

    if (!reference) {
        throw new Error('Invalid payload: missing reference');
    }

    // Map Heleket status to our system status
    let systemStatus = 'pending';
    if (['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
        systemStatus = 'success';
    } else if (['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus) || isFinal === true) {
        if (!['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
            systemStatus = 'failed';
        }
    }

    // Look up the transaction by reference
    const { data: transaction, error: txError } = await supabaseClient
        .from('transactions')
        .select('*, users(*)')
        .eq('reference', reference)
        .single()

    if (txError || !transaction) {
        console.error(`Transaction not found for reference: ${reference}`, txError);
        throw new Error('Transaction not found');
    }

    if (transaction.status === 'success') {
        return new Response(JSON.stringify({ message: 'Already processed' }), { headers: corsHeaders })
    }

    if (systemStatus === 'success') {
        const user_id = transaction.user_id;
        
        // Update Transaction to success
        await supabaseClient.from('transactions').update({
            status: 'success',
            amount: amountUSD, // Ensure we store the final USD amount actually paid
            metadata: { 
                ...transaction.metadata,
                webhook_payload: payload,
                confirmed_at: new Date().toISOString(),
                confirmed_via: 'webhook',
                heleket_status: heleketStatus
            }
        }).eq('id', transaction.id)

        // Increment Balance with Conversion (USD to User Currency)
        const { data: finalAmount, error: rpcError } = await supabaseClient.rpc('add_funds_with_conversion', { 
            p_user_id: user_id, 
            p_amount_usd: amountUSD 
        })

        if (rpcError) {
            console.error('[Webhook] Failed to increment balance via RPC:', rpcError);
            throw rpcError;
        }

        // Compute display amount in user's currency for notification purposes
        // If the payment currency matches the user's preferred currency, use the actual paid amount
        let convertedDisplayAmount = amountUSD;
        let convertedCurrency = 'USD';
        try {
          const userCurrency = transaction.users?.currency || 'USD';
          const paymentCurrency = payload.currency || 'USD';
          
          if (userCurrency === paymentCurrency && payload.amount) {
            convertedDisplayAmount = parseFloat(payload.amount);
            convertedCurrency = userCurrency;
          } else if (userCurrency !== 'USD') {
            const { data: fx } = await supabaseClient
              .from('fx_rates')
              .select('rate, spread_pct')
              .eq('target_currency', userCurrency)
              .single();
            if (fx && fx.rate && fx.rate > 0) {
              const spread = fx.spread_pct || 0;
              convertedDisplayAmount = amountUSD * fx.rate * (1 + (spread / 100));
              convertedCurrency = userCurrency;
            }
          }
        } catch (convErr) {
          console.warn('[Webhook] Failed to compute converted display amount:', convErr);
        }

        // 1. Queue Deposit Notification
        await supabaseClient.from('notifications').insert({
          user_id,
          type: 'deposit_success',
          payload: { 
            amount: amountUSD, 
            currency: 'USD',
            converted_amount: convertedDisplayAmount,
            converted_currency: convertedCurrency,
            reference, 
            gateway: 'heleket'
          },
          status: 'queued'
        })
    } else if (systemStatus === 'failed') {
        await supabaseClient.from('transactions').update({
            status: 'failed',
            metadata: { 
                ...transaction.metadata,
                webhook_payload: payload,
                failed_at: new Date().toISOString(),
                heleket_status: heleketStatus
            }
        }).eq('id', transaction.id)
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Webhook processing error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
