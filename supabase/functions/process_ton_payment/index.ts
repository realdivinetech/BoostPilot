import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SERVICE_ROLE_KEY");
const BOT_INTERNAL_KEY = Deno.env.get("BOT_INTERNAL_KEY");

interface ProcessTonPaymentRequest {
  userId: number;
  userUuid?: string;
  txHash: string;
  amountUsd: number;
  tonPrice: number;
  amountTon: number;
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

    const payload: ProcessTonPaymentRequest = await req.json();
    const { userId, userUuid, txHash, amountUsd, amountTon, tonPrice } = payload;

    if ((!userUuid && !userId) || !txHash || !amountUsd) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // Get user: prefer the UUID (website/app session), fall back to telegram id.
    let user = userUuid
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

    if (!user.data) {
      if (userUuid) {
        // UUID was supplied but the row is gone: fail loudly instead of
        // creating a ghost account.
        return new Response(
          JSON.stringify({ error: "User not found" }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        );
      }
      // Create new user
      const { data: newUser } = await admin
        .from("users")
        .insert({
          telegram_id: userId,
          balance: 0,
          currency: "USD",
        })
        .select()
        .single();
      user.data = newUser;
    }

    // Check if transaction already processed (idempotency)
    const { data: existingTx } = await admin
      .from("transactions")
      .select("id")
      .eq("reference", txHash)
      .single();

    if (existingTx) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: "Transaction already processed" 
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Add funds to user balance
    const newBalance = (user.data.balance || 0) + amountUsd;
    await admin
      .from("users")
      .update({ 
        balance: newBalance,
        updated_at: new Date().toISOString()
      })
      .eq("id", user.data.id);

    // Record transaction
    const { error: txError } = await admin
      .from("transactions")
      .insert({
        user_id: user.data.id,
        type: "add_fund",
        amount: amountUsd,
        currency: "USD",
        reference: txHash,
        status: "success",
        metadata: {
          gateway: "ton",
          amount_ton: amountTon,
          ton_price: tonPrice,
          user_currency: user.data.currency || "USD",
        },
      });

    if (txError) {
      console.error("Transaction record error:", txError);
      throw txError;
    }

    // Compute display amount in user's currency for notification
    let convertedDisplayAmount = amountUsd;
    let convertedCurrency = 'USD';
    try {
      const userCurrency = user.data.currency || 'USD';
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
      console.warn('[TON Payment] Failed to compute converted display amount:', convErr);
    }

    // Queue Deposit Notification
    await admin.from('notifications').insert({
      user_id: user.data.id,
      type: 'deposit_success',
      payload: { 
        amount: amountUsd, 
        currency: 'USD',
        converted_amount: convertedDisplayAmount,
        converted_currency: convertedCurrency,
        reference: txHash, 
        gateway: 'ton'
      },
      status: 'queued'
    });

    // Log for audit trail
    await admin
      .from("audit_logs")
      .insert({
        user_id: user.data.id,
        action: "ton_payment_processed",
        changes: JSON.stringify({
          tx_hash: txHash,
          amount_usd: amountUsd,
          amount_ton: amountTon,
          new_balance: newBalance,
        }),
      })
      .catch(err => console.error("Audit log error:", err));

    return new Response(
      JSON.stringify({
        success: true,
        newBalance,
        message: "TON payment processed successfully",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Process TON Payment Error:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
