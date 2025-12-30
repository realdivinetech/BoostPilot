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

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const res = await fetch("https://api.exchangerate.host/latest?base=USD")
    const data = await res.json()

    if (!data || !data.rates) {
      throw new Error("Failed to fetch FX rates")
    }

    const targets = ["NGN", "EUR"]
    const upserts = []

    for (const target of targets) {
      const rate = data.rates[target]
      if (!rate) continue
      upserts.push({
        base_currency: "USD",
        target_currency: target,
        rate,
        spread_pct: target === "NGN" ? 2.0 : 0.0,
        source: "exchangerate.host",
        updated_at: new Date().toISOString(),
      })
    }

    if (upserts.length > 0) {
      await supabase.from("fx_rates").upsert(upserts, { onConflict: "target_currency" })
    }

    return new Response(JSON.stringify({ success: true, updated: upserts.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    })
  }
})

