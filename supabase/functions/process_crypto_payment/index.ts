import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SERVICE_ROLE_KEY");
const BOT_INTERNAL_KEY = Deno.env.get("BOT_INTERNAL_KEY");

interface ProcessCryptoPaymentRequest {
  userId: number;
  userUuid?: string;
  txHash: string;
  amountUsd: number;
  amount: number;
  price: number;
  network: 'ton' | 'ethereum' | 'polygon' | 'bsc' | 'solana';
  from?: string;
  to?: string;
}

serve(async (req) => {
  // CORS
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  try {
    // Validate authorization
    const authHeader = req.headers.get("Authorization");
    if (authHeader !== `Bearer ${BOT_INTERNAL_KEY}`) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    const payload: ProcessCryptoPaymentRequest = await req.json();
    const { userId, userUuid, txHash, amountUsd, amount, price, network, from, to } = payload;

    // Validate required fields
    if ((!userUuid && !userId) || !txHash || !amountUsd || !network) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: userId, txHash, amountUsd, network" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Validate network
    const validNetworks = ['ton', 'ethereum', 'polygon', 'bsc', 'solana'];
    if (!validNetworks.includes(network)) {
      return new Response(
        JSON.stringify({ error: `Unsupported network: ${network}` }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const admin = createClient(SUPABASE_URL!, SERVICE_ROLE_KEY!);

    // Create idempotency key: network:txHash
    // This prevents duplicate processing of the same payment
    const idempotencyKey = `${network}:${txHash}`;

    console.log(`Processing ${network} payment: ${idempotencyKey}`);

    // Get user: prefer the UUID (website/app session), fall back to telegram id.
    let { data: user, error: userError } = userUuid
      ? await admin
          .from("users")
          .select("id, balance, currency")
          .eq("id", userUuid)
          .maybeSingle()
      : await admin
          .from("users")
          .select("id, balance, currency")
          .eq("telegram_id", userId)
          .single();

    if (userError && userError.code === 'PGRST116') {
      // User doesn't exist - create new user
      const { data: newUser, error: insertError } = await admin
        .from("users")
        .insert({
          telegram_id: userId || null,
          balance: 0,
          currency: "USD",
        })
        .select()
        .single();

      if (insertError) {
        console.error("User creation error:", insertError);
        return new Response(
          JSON.stringify({ error: "Failed to create user" }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      }
      user = newUser;
    } else if (userError) {
      console.error("User fetch error:", userError);
      return new Response(
        JSON.stringify({ error: "Failed to fetch user" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!user) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Check for duplicate (idempotency protection)
    const { data: existingTx, error: checkError } = await admin
      .from("transactions")
      .select("id, amount")
      .eq("reference", idempotencyKey)
      .single();

    if (checkError && checkError.code !== 'PGRST116') {
      console.error("Idempotency check error:", checkError);
      return new Response(
        JSON.stringify({ error: "Failed to check idempotency" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    if (existingTx) {
      console.log(`Payment already processed (idempotent): ${idempotencyKey}`);
      return new Response(
        JSON.stringify({
          success: true,
          message: "Payment already processed",
          newBalance: user.balance,
          duplicate: true
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create payment record in crypto_payments table
    const cryptoSymbol = getCryptoSymbol(network);
    const { data: paymentRecord, error: paymentError } = await admin
      .from("crypto_payments")
      .insert({
        user_id: user.id,
        network: network,
        transaction_hash: txHash,
        status: 'confirmed',
        amount_usd: amountUsd,
        amount_crypto: amount,
        crypto_symbol: cryptoSymbol,
        crypto_price: price,
        from_address: from || '',
        to_address: to || '',
        verified_at: new Date().toISOString(),
        metadata: {
          source: 'miniapp',
          verified_at_ms: Date.now()
        }
      })
      .select()
      .single();

    if (paymentError) {
      console.error("Payment record creation error:", paymentError);
      return new Response(
        JSON.stringify({ error: "Failed to create payment record" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Update user balance (add funds)
    const newBalance = parseFloat(user.balance.toString()) + amountUsd;
    const { error: balanceError } = await admin
      .from("users")
      .update({ 
        balance: newBalance,
        updated_at: new Date().toISOString()
      })
      .eq("id", user.id);

    if (balanceError) {
      console.error("Balance update error:", balanceError);
      return new Response(
        JSON.stringify({ error: "Failed to update balance" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create transaction audit log
    const { error: txError } = await admin
      .from("transactions")
      .insert({
        user_id: user.id,
        type: 'add_fund',
        amount: amountUsd,
        reference: idempotencyKey,
        metadata: {
          network: network,
          crypto_amount: amount,
          price_at_time: price,
          crypto_symbol: cryptoSymbol,
          tx_hash: txHash
        }
      });

    if (txError) {
      console.warn("Transaction log creation failed (non-critical):", txError);
      // Don't fail - payment was already processed
    }

    // Compute display amount in user's currency for notification
    let convertedDisplayAmount = amountUsd;
    let convertedCurrency = 'USD';
    try {
      const userCurrency = user.currency || 'USD';
      if (userCurrency !== 'USD') {
        const { data: fx } = await admin
          .from('fx_rates')
          .select('rate, spread_pct')
          .eq('target_currency', userCurrency)
          .single();
        if (fx && fx.rate && fx.rate > 0) {
          const spread = fx.spread_pct || 0;
          convertedDisplayAmount = amountUsd * fx.rate * (1 + (spread / 100));
          convertedCurrency = userCurrency;
        }
      }
    } catch (convErr) {
      console.warn('[Crypto Payment] Failed to compute converted display amount:', convErr);
    }

    // Queue Deposit Notification
    await admin.from('notifications').insert({
      user_id: user.id,
      type: 'deposit_success',
      payload: { 
        amount: amountUsd, 
        currency: 'USD',
        converted_amount: convertedDisplayAmount,
        converted_currency: convertedCurrency,
        reference: idempotencyKey, 
        gateway: network
      },
      status: 'queued'
    });

    // Create order audit log for compliance
    const { error: auditError } = await admin
      .from("order_audit_logs")
      .insert({
        user_id: user.id,
        action: 'add_fund',
        previous_balance: parseFloat(user.balance.toString()),
        new_balance: newBalance,
        details: {
          type: 'crypto_payment',
          network: network,
          txHash: txHash,
          amount_usd: amountUsd,
          amount_crypto: amount,
          price: price,
          crypto_symbol: cryptoSymbol
        }
      });

    if (auditError) {
      console.warn("Audit log creation failed (non-critical):", auditError);
      // Don't fail - payment was already processed
    }

    console.log(`✓ Payment processed: user=${userId} network=${network} amount=$${amountUsd} balance=$${newBalance}`);

    return new Response(
      JSON.stringify({
        success: true,
        newBalance: newBalance,
        paymentId: paymentRecord.id,
        network: network,
        message: `Successfully added $${amountUsd} via ${network.toUpperCase()}`
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Process crypto payment error:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Internal server error" 
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});

/**
 * Get crypto symbol for network
 */
function getCryptoSymbol(network: string): string {
  const symbols: Record<string, string> = {
    'ton': 'TON',
    'ethereum': 'ETH',
    'polygon': 'MATIC',
    'bsc': 'BNB',
    'solana': 'SOL'
  };
  return symbols[network] || network.toUpperCase();
}
