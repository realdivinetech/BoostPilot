import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.7"
import md5JS from "https://esm.sh/md5";
import { encode as base64Encode } from "https://deno.land/std@0.177.0/encoding/base64.ts";

const HELEKET_API_KEY = Deno.env.get('HELEKET_API_KEY') || '';
const HELEKET_SHOP_ID = Deno.env.get('HELEKET_SHOP_ID') || '';
const HELEKET_MERCHANT_ID = Deno.env.get('HELEKET_MERCHANT_ID') || HELEKET_SHOP_ID;
const HELEKET_BASE_URL = "https://api.heleket.com/v1";
const CRON_SECRET = Deno.env.get('CRON_SECRET');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

async function md5(text: string): Promise<string> {
  return md5JS(text);
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Security: this function CREDITS user balances, so it must never be
  // reachable anonymously — even with no secret configured. The pg_cron
  // scheduler authenticates with the service-role bearer, so require it.
  // (An x-cron-secret header is still accepted as an alternative when
  // CRON_SECRET is configured.)
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  const cronSecretHeader = req.headers.get('x-cron-secret') ?? '';
  const hasValidCronSecret = !!CRON_SECRET && cronSecretHeader === CRON_SECRET;
  if (
    serviceRoleKey.length === 0 ||
    (authorization !== `Bearer ${serviceRoleKey}` && !hasValidCronSecret)
  ) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // 1. Fetch pending add_fund transactions from the last 48 hours
    // We increase to 48h to be sure we don't miss anything that was pending for a while
    const twoDaysAgo = new Date();
    twoDaysAgo.setHours(twoDaysAgo.getHours() - 48);

    const { data: transactions, error: fetchError } = await supabase
      .from('transactions')
      .select('*, users(*)')
      .eq('status', 'pending')
      .eq('type', 'add_fund')
      .gte('created_at', twoDaysAgo.toISOString());

    if (fetchError) throw fetchError;

    console.log(`[Cron] Checking ${transactions?.length || 0} pending transactions...`);

    const results = [];

    if (transactions) {
      for (const tx of transactions) {
        const gateway = tx.metadata?.gateway || 'heleket';
        
        if (gateway === 'heleket') {
          try {
            const invoiceId = tx.metadata?.invoice_id;
            if (!invoiceId) {
              console.warn(`[Cron] No invoice_id for transaction ${tx.id}`);
              continue;
            }

            const payloads = [{ merchant_payment_uuid: invoiceId }, { order_id: invoiceId }];
            let checkResult = null;
            let success = false;

            for (const payloadObj of payloads) {
              const compactPayload = JSON.stringify(payloadObj);
              const b64Text = base64Encode(new TextEncoder().encode(compactPayload));
              const sign = await md5(b64Text + HELEKET_API_KEY);

              for (const ep of ["/payment/info", "/payment/information"]) {
                try {
                  const response = await fetch(`${HELEKET_BASE_URL}${ep}`, {
                    method: 'POST',
                    headers: { 'merchant': HELEKET_MERCHANT_ID, 'Content-Type': 'application/json', 'sign': sign },
                    body: compactPayload
                  });

                  if (response.ok) {
                    checkResult = await response.json();
                    if (checkResult && (checkResult.result || checkResult.status !== 'error')) {
                      success = true;
                      break;
                    }
                  }
                } catch (e) {}
              }
              if (success) break;
            }

            if (!success || !checkResult) {
              results.push({ id: tx.id, status: 'error', message: 'API call failed' });
              continue;
            }

            const result = checkResult.result || checkResult;
            const heleketStatus = result.status || result.payment_status;
            const isFinal = result.is_final || result.state === 2;
            const amountUSD = parseFloat(result.payment_amount_usd || result.amount || tx.amount);

            // Calculate how long the transaction has been pending (in hours)
            const createdAt = new Date(tx.created_at);
            const now = new Date();
            const hoursPending = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);

            let finalStatus = 'pending';
            if (['paid', 'paid_over', 'refund_paid'].includes(heleketStatus)) {
              finalStatus = 'success';
            } else if (['fail', 'system_fail', 'refund_fail', 'cancel', 'wrong_amount'].includes(heleketStatus) || isFinal === true) {
              finalStatus = 'failed';
            } else if (hoursPending > 24) {
              // Heleket transactions that are still pending after 24 hours should be marked as failed
              // per user request "if heleket has been pending for some time that heleket required it is changed to failed"
              finalStatus = 'failed';
              console.log(`[Cron] Marking Heleket transaction ${tx.id} as failed due to timeout (Pending for ${hoursPending.toFixed(1)}h)`);
            }

            if (finalStatus === 'success') {
              // Use atomic webhook RPC for idempotency protection
              // Generate unique external reference for cron job (prevents duplicate processing)
              const cronReference = `cron_${tx.id}_${new Date().toISOString()}`;
              
              const { data: rpcResult, error: rpcError } = await supabase.rpc('process_webhook_deposit_atomic', {
                p_transaction_id: tx.id,
                p_user_id: tx.user_id,
                p_gateway: 'heleket_cron',
                p_external_reference: cronReference,
                p_event_type: 'cron_check',
                p_amount_usd: amountUSD,
                p_metadata: {
                  ...tx.metadata,
                  cron_check_payload: checkResult,
                  confirmed_at: new Date().toISOString(),
                  confirmed_via: 'cron'
                }
              });

              if (rpcError || !rpcResult) {
                console.error(`[Cron] Failed to process Heleket deposit for ${tx.id}:`, rpcError);
                throw rpcError || new Error('RPC failed');
              }

              results.push({ id: tx.id, status: 'success' });
            } else if (finalStatus === 'failed') {
              await supabase.from('transactions').update({
                status: 'failed',
                metadata: { ...tx.metadata, cron_check_payload: checkResult, failed_at: new Date().toISOString() }
              }).eq('id', tx.id);
              results.push({ id: tx.id, status: 'failed' });
            } else {
              results.push({ id: tx.id, status: 'still_pending', heleketStatus });
            }
          } catch (err) {
            console.error(`[Cron] Failed to process Heleket transaction ${tx.id}:`, err);
            results.push({ id: tx.id, status: 'error', error: err.message });
          }
        } else if (gateway === 'korapay') {
          try {
            const KORAPAY_SECRET_KEY = Deno.env.get('KORAPAY_SECRET_KEY') || '';
            const invoiceId = tx.metadata?.invoice_id;
            const korapayReference = tx.metadata?.korapay_reference;
            const verifyRef = invoiceId || korapayReference;
            if (!verifyRef) {
              console.warn(`[Cron] No Korapay reference for transaction ${tx.id}`);
              continue;
            }
            
            // Use the same endpoint style as the app (merchant api v1 charge lookup by reference)
            const response = await fetch(`https://api.korapay.com/merchant/api/v1/charges/${verifyRef}`, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${KORAPAY_SECRET_KEY}`,
                'Content-Type': 'application/json'
              }
            });

            if (response.ok) {
              const checkResult = await response.json();
              // Korapay returns { status: true, data: {...} } for success
              if (checkResult && (checkResult.status === true || checkResult.status === 'success') && checkResult.data?.status === 'success') {
                const data = checkResult.data;
                const amountPaidLocal = Number(data.amount_paid ?? data.amount ?? 0);
                const expectedLocal = Number(tx.metadata?.amount_local ?? amountPaidLocal);
                const fxRate = tx.metadata?.fx_rate || 1.0;
                
                // The user was charged a ROUNDED local amount (create/route.ts
                // Math.round), so the paid amount legitimately differs from the
                // exact conversion by a few local units. Accept up to 1 local
                // unit or 1% — anything larger is a wrong_amount and must never
                // silently credit the float recomputed from the paid amount.
                const tolerance = Math.max(1, Math.abs(expectedLocal) * 0.01);
                if (Math.abs(amountPaidLocal - expectedLocal) > tolerance) {
                  console.warn(`[Cron] Korapay tx ${tx.id} amount mismatch: paid ${amountPaidLocal}, expected ${expectedLocal} — marking failed`);
                  await supabase.from('transactions').update({
                    status: 'failed',
                    metadata: {
                      ...tx.metadata,
                      cron_check_payload: checkResult,
                      failed_at: new Date().toISOString(),
                      failure_reason: 'amount_mismatch'
                    }
                  }).eq('id', tx.id);
                  results.push({ id: tx.id, status: 'failed', message: 'amount_mismatch' });
                  continue;
                }

                // Credit the intended charge (tx.amount), not a recomputed float.
                const { data: gatewaySettings } = await supabase
                  .from('settings')
                  .select('value')
                  .eq('key', 'gateways')
                  .single();
                
                const markupPct = gatewaySettings?.value?.korapay?.markup_pct || 1.5;
                const markupMultiplier = 1 + (markupPct / 100);
                const actualAmountUSD = Number(tx.amount || 0);

                // Update transaction and user balance atomically using the new idempotent RPC
                const cronReference = `cron_${tx.id}_${new Date().toISOString()}`;
                const { data: rpcResult, error: rpcError } = await supabase.rpc('process_webhook_deposit_atomic', {
                  p_transaction_id: tx.id,
                  p_user_id: tx.user_id,
                  p_gateway: 'korapay_cron',
                  p_external_reference: cronReference,
                  p_event_type: 'cron_check',
                  p_amount_usd: actualAmountUSD,
                  p_metadata: {
                    ...tx.metadata,
                    cron_check_payload: checkResult,
                    confirmed_at: new Date().toISOString(),
                    confirmed_via: 'cron',
                    paid_local: amountPaidLocal,
                    expected_local: expectedLocal,
                    fx_rate: fxRate,
                    markup_multiplier: markupMultiplier
                  }
                });

                if (rpcError || !rpcResult) {
                  console.error(`[Cron] Failed to process Korapay deposit for ${tx.id}:`, rpcError);
                  throw rpcError || new Error('RPC failed');
                }

                results.push({ id: tx.id, status: 'success' });
              } else if (checkResult && ['failed', 'cancelled', 'expired'].includes(checkResult.data?.status)) {
                await supabase.from('transactions').update({
                  status: 'failed',
                  metadata: { ...tx.metadata, cron_check_payload: checkResult, failed_at: new Date().toISOString() }
                }).eq('id', tx.id);
                results.push({ id: tx.id, status: 'failed' });
              }
            }
          } catch (err) {
            console.error(`[Cron] Failed to process Korapay transaction ${tx.id}:`, err);
            results.push({ id: tx.id, status: 'error', error: err.message });
          }
        } else {
          // Future gateways implementation
          results.push({ id: tx.id, status: 'skipped', message: `Gateway ${gateway} not implemented in cron yet` });
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, processed: results.length, results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('[Cron] Fatal error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
