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

    const raw = await req.text()
    const signature = req.headers.get('sign') || req.headers.get('x-heleket-signature') || ''
    const apiKey = Deno.env.get('HELEKET_API_KEY') ?? ''
    const botToken = Deno.env.get('BOT_TOKEN')
    
    // Heleket signature is md5(base64(payload) + key)
    const b64Text = base64Encode(new TextEncoder().encode(raw));
    
    let expectedSign = '';
    try {
      expectedSign = await md5(b64Text + apiKey);
    } catch (e) {
      console.error("MD5 hash failed. Environment might not support MD5 in crypto.subtle.digest");
      throw new Error("Internal hash error");
    }

    if (signature.toLowerCase() !== expectedSign.toLowerCase()) {
      console.error(`Signature mismatch. Received: ${signature}, Expected: ${expectedSign}`);
      // Fallback: some gateways use md5(raw + key)
      const expectedSignRaw = await md5(raw + apiKey);
      if (signature.toLowerCase() !== expectedSignRaw.toLowerCase()) {
         throw new Error('Invalid signature');
      }
    }

    const payload = JSON.parse(raw)
    const reference = payload.order_id || payload.reference;
    const status = payload.status;
    const amount = parseFloat(payload.amount);
    const currency = payload.currency || 'USD';

    if (!reference) {
        throw new Error('Invalid payload: missing reference');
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

    if (status === 'success' || status === 'completed' || status === 'paid') {
        const user_id = transaction.user_id;
        
        // Convert to USD if needed (though we expect USD)
        let amountUSD = amount;
        if (currency !== 'USD') {
            const { data: sourceFx } = await supabaseClient
                .from('fx_rates')
                .select('rate, spread_pct')
                .eq('target_currency', currency)
                .single()
            
            if (sourceFx) {
                amountUSD = amount / (sourceFx.rate * (1 + (sourceFx.spread_pct / 100)))
            } else {
                console.error(`FX rate for ${currency} not found!`)
                // If no FX rate, we use the amount as is but log a warning
            }
        }

        // Update Transaction to success
        await supabaseClient.from('transactions').update({
            status: 'success',
            amount: amountUSD, // Ensure we store the final USD amount
            metadata: { 
                ...transaction.metadata,
                webhook_payload: payload,
                confirmed_at: new Date().toISOString()
            }
        }).eq('id', transaction.id)

        // Increment Balance in USD
        await supabaseClient.rpc('increment_balance', { p_user_id: user_id, p_amount: amountUSD })

        // 1. Audit/Internal Notification
        await supabaseClient.from('notifications').insert({
          user_id,
          type: 'deposit_success',
          payload: { 
            amount: amountUSD, 
            currency: 'USD',
            reference, 
            gateway: 'heleket'
          },
          status: 'sent'
        })

        // 2. Telegram Notification
        if (transaction.users?.telegram_id && botToken) {
          const message = `💰 *Deposit Successful!*\n\n` +
            `Your deposit has been processed and your balance updated.\n\n` +
            `💵 Amount: *$${amountUSD.toFixed(2)}*\n` +
            `🆔 Reference: \`${reference}\`\n\n` +
            `Thank you for topping up! 🚀`;

          try {
            const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: transaction.users.telegram_id,
                text: message,
                parse_mode: 'Markdown'
              })
            });
            
            if (!tgRes.ok) {
              const errText = await tgRes.text();
              console.error(`[Webhook Heleket] Telegram Notify Failed for user ${transaction.users.telegram_id}:`, errText);
            }
          } catch (err) {
            console.error(`[Webhook Heleket] Telegram Notify Error:`, err);
          }
        }

        // Large deposit alert (extra notification for admin or special handling)
        if (amountUSD >= 500) {
          await supabaseClient.from('notifications').insert({
            user_id,
            type: 'large_deposit',
            payload: { amount: amountUSD, reference, when: new Date().toISOString() },
            status: 'queued'
          })
        }
    } else if (status === 'failed' || status === 'canceled') {
        await supabaseClient.from('transactions').update({
            status: 'failed',
            metadata: { 
                ...transaction.metadata,
                webhook_payload: payload,
                failed_at: new Date().toISOString()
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
