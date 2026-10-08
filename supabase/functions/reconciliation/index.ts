import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  // This function reconciles balances and can move money — it must never be
  // reachable anonymously. Require the service-role bearer.
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authorization = req.headers.get("authorization") ?? "";
  if (
    serviceRoleKey.length === 0 ||
    authorization !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const { data: users } = await supabase
      .from("users")
      .select("id, balance, currency, username")

    if (!users || users.length === 0) {
      return new Response(JSON.stringify({ message: "No users" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      })
    }

    const anomalies: Array<{
      user_id: string
      username?: string
      balance: number
      ledger_sum: number
      diff: number
    }> = []

    for (const u of users) {
      const { data: tx } = await supabase
        .from("transactions")
        .select("amount, status")
        .eq("user_id", u.id)

      const ledgerSum = (tx ?? []).reduce((sum, t) => {
        // Only count successful transactions towards ledger
        return t.status === "success" ? sum + Number(t.amount) : sum
      }, 0)

      const diff = Number(u.balance) - ledgerSum

      if (Math.abs(diff) > 0.001) {
        anomalies.push({
          user_id: u.id,
          username: u.username,
          balance: Number(u.balance),
          ledger_sum: ledgerSum,
          diff,
        })

        await supabase.from("audit_logs").insert({
          actor_type: "system",
          actor_id: "reconciliation",
          action: "balance_mismatch",
          entity_type: "user",
          entity_id: u.id,
          before_state: { balance: u.balance },
          after_state: { ledger_sum: ledgerSum, diff },
        })
      }
    }

    return new Response(JSON.stringify({ success: true, anomalies }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    })
  }
})

