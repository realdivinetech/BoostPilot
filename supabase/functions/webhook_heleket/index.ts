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
  const startTime = Date.now();
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  )

  let payload: any;
  try {
    // IP Whitelist Check (31.133.220.8)
    const clientIp = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || '';
    const HELEKET_IP = '31.133.220.8';
    
    if (clientIp && !clientIp.includes(HELEKET_IP) && Deno.env.get('ENVIRONMENT') === 'production') {
      console.warn(`Blocked request from unauthorized IP: ${clientIp}`);
      return new Response(JSON.stringify({ error: 'Unauthorized IP' }), { status: 403, headers: corsHeaders });
    }

    const raw = await req.text()
    payload = JSON.parse(raw)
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
    
    // Sort keys alphabetically for consistent signature verification
    const sortedPayload: any = {};
    Object.keys(payload).sort().forEach(key => {
      if (key !== 'sign') {
        sortedPayload[key] = payload[key];
      }
    });

    const compactJson = JSON.stringify(sortedPayload).replace(/\//g, '\\/');
    const b64Text = base64Encode(new TextEncoder().encode(compactJson));
    const expectedSign = await md5(b64Text + apiKey);

    if (signature.toLowerCase() !== expectedSign.toLowerCase()) {
      console.error('[Webhook] Signature verification failed!', {
        reference: payload.order_id || payload.reference || payload.uuid,
      });
      return new Response(JSON.stringify({ success: false, error: 'Invalid signature' }), { status: 403, headers: corsHeaders });
    }

    const reference = payload.order_id || payload.reference || payload.uuid;
    const heleketStatus = payload.status;
    
    console.log(`[Heleket Webhook] Received event for ${reference}: ${heleketStatus}`);

    // BLOCK TEST WEBHOOKS (unless explicitly allowed)
    if ((reference && reference.includes('TEST')) || (payload.test === true)) {
      const allowTestWebhooks = Deno.env.get('ALLOW_TEST_WEBHOOKS') === 'true';
      if (!allowTestWebhooks) {
        console.warn('[Heleket Webhook] Blocked test webhook:', { reference, test: payload.test });
        return new Response(JSON.stringify({ error: 'Test webhooks not allowed in this environment' }), { status: 403, headers: corsHeaders });
      }
    }

    // 1. Check for Idempotency
    const { data: existingLog } = await supabaseClient
      .from('webhook_logs')
      .select('status')
      .eq('gateway', 'heleket')
      .eq('external_reference', reference)
      .eq('event_type', heleketStatus)
      .maybeSingle();

    if (existingLog && existingLog.status === 'success') {
      return new Response(JSON.stringify({ success: true, message: 'Already processed' }), { status: 200, headers: corsHeaders });
    }

    const amountUSD = parseFloat(payload.payment_amount_usd || payload.amount);
    
    // Look up the transaction
    const { data: transaction, error: txError } = await supabaseClient
        .from('transactions')
        .select('*, users(*)')
        .eq('reference', reference)
        .single();

    if (txError || !transaction) {
        console.error(`Transaction not found for reference: ${reference}`);
        return new Response(JSON.stringify({ error: 'Transaction not found' }), { status: 404, headers: corsHeaders });
    }

    // VALIDATE: Webhook amount must match transaction amount (within 0.01 USD tolerance for rounding)
    const amountDifference = Math.abs((transaction.amount || 0) - amountUSD);
    const allowedTolerance = 0.01; // $0.01 USD tolerance
    if (amountDifference > allowedTolerance) {
        console.error('[Webhook] Amount mismatch - potential fraud or error', {
            reference,
            expectedAmount: transaction.amount,
            receivedAmount: amountUSD,
            difference: amountDifference
        });
        return new Response(JSON.stringify({ 
            error: 'Amount mismatch - webhook rejected',
            expectedAmount: transaction.amount,
            receivedAmount: amountUSD
        }), { status: 400, headers: corsHeaders });
    }

    // Map Heleket status to our system status
    let systemStatus = 'pending';
    if (['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
        systemStatus = 'success';
    } else if (['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus)) {
        systemStatus = 'failed';
    }

    if (systemStatus === 'success' && transaction.status === 'pending') {
        const user_id = transaction.user_id;
        
        // Use ATOMIC RPC to process deposit with idempotency guarantee
        // This ensures:
        // 1. Transaction is locked atomically
        // 2. Webhook logs checked for idempotency
        // 3. Balance credited ONLY once per unique webhook event
        const { data: rpcResult, error: rpcError } = await supabaseClient.rpc('process_webhook_deposit_atomic', {
          p_transaction_id: transaction.id,
          p_user_id: user_id,
          p_gateway: 'heleket',
          p_external_reference: reference,
          p_event_type: heleketStatus,
          p_amount_usd: amountUSD,
          p_metadata: { 
            ...transaction.metadata,
            webhook_payload: payload,
            confirmed_at: new Date().toISOString(),
            confirmed_via: 'webhook',
            heleket_status: heleketStatus
          }
        });

        if (rpcError || !rpcResult) {
            console.error('[Webhook] Failed to process deposit via RPC:', rpcError);
            throw rpcError || new Error('RPC failed to process deposit');
        }

        // Check if this payment was for a specific order and update order status
        if (transaction.metadata?.order_id) {
          try {
            const { error: orderError } = await supabaseClient.rpc('sync_order_status', {
              p_order_id: transaction.metadata.order_id,
              p_new_status: 'processing',
              p_start_count: transaction.metadata.start_count || 0,
              p_remain: transaction.metadata.quantity || 0,
              p_charge_usd: amountUSD
            });

            if (orderError) {
              console.error('[Webhook] Failed to update order status:', orderError);
              // Don't fail the webhook for this, just log it
            } else {
              console.log(`[Webhook] Updated order ${transaction.metadata.order_id} to processing`);
            }
          } catch (orderUpdateError) {
            console.error('[Webhook] Order status update error:', orderUpdateError);
          }
        }

        // Compute display amount for notification
        let convertedDisplayAmount = amountUSD;
        let convertedCurrency = 'USD';
        try {
          const userCurrency = transaction.users?.currency || 'USD';
          if (userCurrency !== 'USD') {
            const { data: fx } = await supabaseClient.from('fx_rates').select('rate, spread_pct').eq('target_currency', userCurrency).single();
            if (fx && fx.rate > 0) {
              convertedDisplayAmount = amountUSD * fx.rate * (1 + (fx.spread_pct || 0) / 100);
              convertedCurrency = userCurrency;
            }
          }
        } catch (e) {}

        await supabaseClient.from('notifications').insert({
          user_id,
          type: 'deposit_success',
          payload: { amount: amountUSD, currency: 'USD', converted_amount: convertedDisplayAmount, converted_currency: convertedCurrency, reference, gateway: 'heleket' },
          status: 'queued'
        });
    } else if (systemStatus === 'failed') {
        await supabaseClient.from('transactions').update({
            status: 'failed',
            metadata: { ...transaction.metadata, webhook_payload: payload, failed_at: new Date().toISOString() }
        }).eq('id', transaction.id);
    }

    // Log Success
    await supabaseClient.from('webhook_logs').upsert({
      gateway: 'heleket',
      external_reference: reference,
      event_type: heleketStatus,
      payload: payload,
      status: 'success',
      processing_time_ms: Date.now() - startTime,
      processed_at: new Date().toISOString()
    });

    // Slow Processing Alert (> 30s)
    const duration = Date.now() - startTime;
    if (duration > 30000) {
      await supabaseClient.from('notifications').insert({
        user_id: null,
        type: 'admin_alert',
        payload: { title: 'Slow Webhook Warning', message: `Heleket webhook for ${reference} took ${duration}ms.`, gateway: 'heleket', reference },
        status: 'queued'
      });
    }

    return new Response(JSON.stringify({ success: true }), { status: 200, headers: corsHeaders });

  } catch (error: any) {
    console.error('Webhook processing error:', error);
    try {
      await supabaseClient.from('webhook_logs').insert({
        gateway: 'heleket',
        external_reference: payload?.order_id || payload?.reference || 'unknown',
        event_type: payload?.status || 'unknown',
        payload: payload || {},
        status: 'error',
        error_message: error.message,
        processing_time_ms: Date.now() - startTime,
        processed_at: new Date().toISOString()
      });
    } catch (e) {}
    return new Response(JSON.stringify({ success: false, error: error.message }), { status: 400, headers: corsHeaders });
  }
})
