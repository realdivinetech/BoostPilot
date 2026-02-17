import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function verifySignature(payload: string, signature: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const data = encoder.encode(payload);

  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    data
  );

  const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

  return signature === expectedSignature;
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

    const rawPayload = await req.text()
    const payload = JSON.parse(rawPayload)
    const signature = req.headers.get('x-korapay-signature') || ''
    const webhookSecret = Deno.env.get('KORAPAY_WEBHOOK_SECRET') ?? Deno.env.get('KORAPAY_SECRET_KEY') ?? ''

    if (!signature) {
      console.error('[Korapay Webhook] Missing signature');
      return new Response(JSON.stringify({ error: 'Missing signature' }), { status: 401, headers: corsHeaders });
    }

    if (!webhookSecret) {
      console.error('[Korapay Webhook] Missing webhook secret');
      return new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500, headers: corsHeaders });
    }

    // Korapay documentation: HMAC SHA256 of the raw request body
    const isValid = await verifySignature(rawPayload, signature, webhookSecret);

    if (!isValid) {
      console.error('[Korapay Webhook] Signature mismatch');
      return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401, headers: corsHeaders });
    }

    const event = payload.event;
    const data = payload.data;

    console.log(`[Korapay Webhook] Received event: ${event}`, data.reference);
    
    if (event === 'charge.success') {
      const reference = data.reference;

      const { data: transaction, error: txError } = await supabaseClient
        .from('transactions')
        .select('*, users(*)')
        .or(`metadata->>invoice_id.eq.${reference},metadata->>korapay_reference.eq.${reference}`)
        .single();

      if (txError || !transaction) {
        console.error('[Korapay Webhook] Transaction not found:', reference);
        return new Response(JSON.stringify({ error: 'Transaction not found' }), { status: 404, headers: corsHeaders });
      }

      if (transaction.status === 'pending') {
        const amountPaidLocal = data.amount_paid || data.amount;
        const expectedAmountLocal = data.amount;
        const fxRate = transaction.metadata?.fx_rate || 1.0;
        
        // Calculate the actual USD amount to credit
        // We always credit the user based on what they actually paid, 
        // minus the markup we applied.
        // markup_multiplier = 1 + (markup_pct / 100)
        // final_amount_usd = base_amount_usd * markup_multiplier
        // amount_local = final_amount_usd * fx_rate
        // base_amount_usd = amount_local / (fx_rate * markup_multiplier)
        
        const { data: gatewaySettings } = await supabaseClient
          .from('settings')
          .select('value')
          .eq('key', 'gateways')
          .single();
        
        const markupPct = gatewaySettings?.value?.korapay?.markup_pct || 1.5;
        const markupMultiplier = 1 + (markupPct / 100);
        
        const actualAmountUSD = amountPaidLocal / (fxRate * markupMultiplier);
        
        // Update transaction status
        const { error: updateError } = await supabaseClient
          .from('transactions')
          .update({
            status: 'success',
            amount: actualAmountUSD, // Update with actual USD value paid
            metadata: {
              ...transaction.metadata,
              webhook_payload: payload,
              amount_paid_local: amountPaidLocal,
              expected_amount_local: expectedAmountLocal,
              actual_amount_usd: actualAmountUSD,
              confirmed_at: new Date().toISOString(),
              confirmed_via: 'webhook',
              is_partial: amountPaidLocal < expectedAmountLocal,
              is_overpayment: amountPaidLocal > expectedAmountLocal
            }
          })
          .eq('id', transaction.id);

        if (updateError) {
          console.error('[Korapay Webhook] Failed to update transaction:', updateError);
          throw updateError;
        }

        // Increment user balance
        const { error: rpcError } = await supabaseClient.rpc('add_funds_with_conversion', {
          p_user_id: transaction.user_id,
          p_amount_usd: actualAmountUSD
        });

        if (rpcError) {
          console.error('[Korapay Webhook] Failed to increment balance:', rpcError);
          throw rpcError;
        }

        // Use the actual currency and amount from Korapay for notification
        // This ensures if they paid 508 NGN, we show 508 NGN, not a rounded USD equivalent
        const actualCurrency = data.currency || transaction.metadata?.currency_local || 'USD';
        const actualAmountLocal = amountPaidLocal;

        // Queue Deposit Notification
        await supabaseClient.from('notifications').insert({
          user_id: transaction.user_id,
          type: 'deposit_success',
          payload: { 
            amount: actualAmountUSD, 
            currency: 'USD',
            converted_amount: actualAmountLocal,
            converted_currency: actualCurrency,
            reference, 
            gateway: 'korapay'
          },
          status: 'queued'
        });

        console.log(`[Korapay Webhook] Successfully processed payment for user ${transaction.user_id}: ${actualAmountLocal} ${actualCurrency} ($${actualAmountUSD})`);
      } else {
        console.log(`[Korapay Webhook] Transaction ${reference} already processed with status: ${transaction.status}`);
      }
    } else if (event === 'charge.failed') {
      const reference = data.reference;

      const { data: transaction } = await supabaseClient
        .from('transactions')
        .select('id, metadata')
        .or(`metadata->>invoice_id.eq.${reference},metadata->>korapay_reference.eq.${reference}`)
        .single();

      if (transaction) {
        await supabaseClient
          .from('transactions')
          .update({
            status: 'failed',
            metadata: {
              ...transaction.metadata,
              webhook_payload: payload,
              failed_at: new Date().toISOString()
            }
          })
          .eq('id', transaction.id);
      }
    }

    return new Response(JSON.stringify({ success: true }), { 
      status: 200, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });

  } catch (error: any) {
    console.error('[Korapay Webhook] Error:', error);
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
})
