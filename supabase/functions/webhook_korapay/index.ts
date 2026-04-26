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

  return signature.trim().toLowerCase() === expectedSignature.toLowerCase();
}

serve(async (req: Request) => {
  const startTime = Date.now();
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  const logWebhookAttempt = async (status: 'success' | 'error', message?: string, ref?: string, ev?: string, payloadData?: any) => {
    try {
      await supabaseClient.from('webhook_logs').upsert({
        gateway: 'korapay',
        external_reference: ref || payloadData?.data?.reference || payloadData?.data?.payment_reference || 'unknown',
        event_type: ev || payloadData?.event || 'unknown',
        payload: payloadData || {},
        status: status,
        error_message: message,
        processing_time_ms: Date.now() - startTime,
        processed_at: new Date().toISOString()
      }, {
        onConflict: 'gateway,external_reference,event_type'
      });
    } catch (err) {
      console.error('[Korapay Webhook] Failed to log attempt:', err);
    }
  };

  let payload: any;
  let rawPayload: string;

  try {
    rawPayload = await req.text()
    payload = JSON.parse(rawPayload)
    const event = payload.event;
    const data = payload.data;
    const reference = data?.reference || data?.payment_reference;

    // IP WHITELIST CHECK: Korapay IPs (add more as needed)
    const clientIp = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || '';
    const KORAPAY_IPS = ['52.209.88.145', '52.209.88.146']; // Add all Korapay webhook IPs
    
    if (clientIp && Deno.env.get('ENVIRONMENT') === 'production') {
      const isAllowed = KORAPAY_IPS.some(ip => clientIp.includes(ip));
      if (!isAllowed) {
        console.warn(`[Korapay Webhook] Unauthorized IP: ${clientIp}. Proceeding but logging.`);
        // We log it but DON'T block yet, to help identify if this is the culprit
        await logWebhookAttempt('error', `Warning: Unauthorized IP ${clientIp}`, reference, event, payload);
      }
    }

    const signature = req.headers.get('x-korapay-signature') || ''
    const webhookSecret = Deno.env.get('KORAPAY_SECRET_KEY') ?? Deno.env.get('KORAPAY_WEBHOOK_SECRET') ?? ''

    if (!signature) {
      console.error('[Korapay Webhook] Missing signature');
      await logWebhookAttempt('error', 'Missing signature', reference, event, payload);
      return new Response(JSON.stringify({ error: 'Missing signature' }), { status: 401, headers: corsHeaders });
    }

    if (!webhookSecret) {
      console.error('[Korapay Webhook] Missing webhook secret');
      await logWebhookAttempt('error', 'Server misconfigured: missing secret', reference, event, payload);
      return new Response(JSON.stringify({ error: 'Server misconfigured' }), { status: 500, headers: corsHeaders });
    }

    // Korapay documentation: HMAC SHA256 of ONLY the `data` object
    // Using JSON.stringify(data) is what their Node.js example shows.
    const signedBody = JSON.stringify(data ?? {});
    const isValid = await verifySignature(signedBody, signature, webhookSecret);

    if (!isValid) {
      console.error('[Korapay Webhook] Signature mismatch', {
        event,
        reference,
        clientIp,
        receivedSignature: signature
      });
      
      await logWebhookAttempt('error', `Invalid signature. Expected format check: data object HMAC.`, reference, event, payload);
      return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401, headers: corsHeaders });
    }

    const allowTestWebhooks = (Deno.env.get('ALLOW_TEST_WEBHOOKS') || '').toLowerCase() === 'true';

    console.log(`[Korapay Webhook] Processing event: ${event}`, reference);

    // 1. Check for Idempotency using a dedicated log table
    const { data: existingLog } = await supabaseClient
      .from('webhook_logs')
      .select('id, status, processed_at')
      .eq('gateway', 'korapay')
      .eq('external_reference', reference)
      .eq('event_type', event)
      .maybeSingle();

    if (existingLog && existingLog.status === 'success') {
      console.log(`[Korapay Webhook] Already processed event ${event} for ${reference}`);
      return new Response(JSON.stringify({ success: true, message: 'Already processed' }), { status: 200, headers: corsHeaders });
    }

    // 2. Start Processing
    if (event === 'charge.success' || (event === 'transfer.success' && reference)) {
      // Look up by multiple possible reference fields to be safe
      const { data: transactions, error: txError } = await supabaseClient
        .from('transactions')
        .select('*, users(*)')
        .or(`metadata->>invoice_id.eq.${reference},metadata->>korapay_reference.eq.${reference},reference.eq.${reference}`);

      if (txError || !transactions || transactions.length === 0) {
        console.error('[Korapay Webhook] Transaction not found:', reference);
        await logWebhookAttempt('error', 'Transaction not found', reference, event, payload);
        return new Response(JSON.stringify({ error: 'Transaction not found' }), { status: 404, headers: corsHeaders });
      }

      const transaction = transactions[0];

      if (transaction.status === 'pending') {
        const amountPaidLocal = Number(data.amount);
        const expectedAmountLocal = Number(transaction.metadata?.amount_local);
        
        let actualAmountUSD: number;
        
        // PREFER: Direct comparison with the local amount we recorded at creation
        if (expectedAmountLocal && !isNaN(expectedAmountLocal)) {
          const diff = Math.abs(amountPaidLocal - expectedAmountLocal);
          // If local amount matches (within 0.01 tolerance), we trust the stored USD amount
          if (diff < 0.01) {
            actualAmountUSD = transaction.amount;
            console.log(`[Korapay Webhook] Amount verified via metadata match: ${amountPaidLocal} ${data.currency}`);
          } else {
            // Amount mismatch against metadata
            console.error('[Korapay Webhook] Amount mismatch against metadata', {
              reference,
              expected: expectedAmountLocal,
              received: amountPaidLocal
            });
            await logWebhookAttempt('error', `Amount mismatch: expected ${expectedAmountLocal}, received ${amountPaidLocal}`, reference, event, payload);
            return new Response(JSON.stringify({ error: 'Amount mismatch' }), { status: 400, headers: corsHeaders });
          }
        } else {
          // FALLBACK: Recalculate using settings (old method, more fragile)
          console.warn(`[Korapay Webhook] Falling back to recalculation for ${reference}`);
          const fxRate = transaction.metadata?.fx_rate || 1.0;
          const { data: gatewaySettings } = await supabaseClient
            .from('settings')
            .select('value')
            .eq('key', 'gateways')
            .single();
          
          const markupPct = gatewaySettings?.value?.korapay?.markup_pct || 1.5;
          const markupMultiplier = 1 + (markupPct / 100);
          actualAmountUSD = amountPaidLocal / (fxRate * markupMultiplier);
          
          const expectedAmountUSD = transaction.amount || 0;
          const amountDifference = Math.abs(actualAmountUSD - expectedAmountUSD);
          const allowedTolerance = Math.max(0.01, expectedAmountUSD * 0.01);
          
          if (amountDifference > allowedTolerance) {
            console.error('[Korapay Webhook] Amount mismatch in fallback validation', {
              reference,
              expectedAmount: expectedAmountUSD,
              actualAmount: actualAmountUSD
            });
            return new Response(JSON.stringify({ error: 'Amount mismatch' }), { status: 400, headers: corsHeaders });
          }
        }
        
        // Update transaction and user balance in a single ATOMIC flow
        // Using new atomic RPC that prevents double-credits via idempotency
        const { data: rpcResult, error: rpcError } = await supabaseClient.rpc('process_webhook_deposit_atomic', {
          p_transaction_id: transaction.id,
          p_user_id: transaction.user_id,
          p_gateway: 'korapay',
          p_external_reference: reference,
          p_event_type: event,
          p_amount_usd: actualAmountUSD,
          p_metadata: {
            ...transaction.metadata,
            webhook_payload: payload,
            amount_paid_local: amountPaidLocal,
            actual_amount_usd: actualAmountUSD,
            confirmed_at: new Date().toISOString(),
            confirmed_via: 'webhook'
          }
        });

        if (rpcError) {
          console.error('[Korapay Webhook] RPC Processing Error:', rpcError);
          throw rpcError;
        }

        // 3. Check if this payment was for a specific order and update order status
        if (transaction.metadata?.order_id) {
          try {
            const { error: orderError } = await supabaseClient.rpc('sync_order_status', {
              p_order_id: transaction.metadata.order_id,
              p_new_status: 'processing',
              p_start_count: transaction.metadata.start_count || 0,
              p_remain: transaction.metadata.quantity || 0,
              p_charge_usd: actualAmountUSD
            });

            if (orderError) {
              console.error('[Korapay Webhook] Failed to update order status:', orderError);
              // Don't fail the webhook for this, just log it
            } else {
              console.log(`[Korapay Webhook] Updated order ${transaction.metadata.order_id} to processing`);
            }
          } catch (orderUpdateError) {
            console.error('[Korapay Webhook] Order status update error:', orderUpdateError);
          }
        }

        // 4. Queue Notification
        const actualCurrency = data.currency || transaction.metadata?.currency_local || 'USD';
        await supabaseClient.from('notifications').insert({
          user_id: transaction.user_id,
          type: 'deposit_success',
          payload: { 
            amount: actualAmountUSD, 
            currency: 'USD',
            converted_amount: amountPaidLocal,
            converted_currency: actualCurrency,
            reference, 
            gateway: 'korapay'
          },
          status: 'queued'
        });

        console.log(`[Korapay Webhook] Successfully processed ${reference} in ${Date.now() - startTime}ms`);
      }
    }

    // 4. Log Success
    await logWebhookAttempt('success', undefined, reference, event, payload);

    // 5. Check if processing was slow (> 30s) and alert if so
    const duration = Date.now() - startTime;
    if (duration > 30000) {
      await supabaseClient.from('notifications').insert({
        user_id: null,
        type: 'admin_alert',
        payload: {
          title: 'Slow Webhook Warning',
          message: `Korapay webhook for ${reference} took ${duration}ms to process.`,
          gateway: 'korapay',
          reference: reference
        },
        status: 'queued'
      });
    }

    return new Response(JSON.stringify({ success: true }), { 
      status: 200, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });

  } catch (error: any) {
    console.error('[Korapay Webhook] Error:', error);
    
    // Log Failure
    await logWebhookAttempt('error', error.message, undefined, undefined, payload);

    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
})
