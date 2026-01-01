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

    const authHeader = req.headers.get("authorization") || ""
    const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7) : ""
    if (!token) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 })
    }
    const { data: userData, error: userErr } = await supabase.auth.getUser(token as any)
    if (userErr || !userData?.user?.email) {
      return new Response(JSON.stringify({ success: false, error: "Forbidden" }), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 403 })
    }
    const email = String(userData.user.email).toLowerCase()
    const { data: roleRec } = await supabase.from("admin_roles").select("role").eq("email", email).maybeSingle()
    if (!roleRec?.role) {
      return new Response(JSON.stringify({ success: false, error: "Forbidden" }), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 403 })
    }

    const res = await fetch("https://api.exchangerate-api.com/v4/latest/USD")
    const data = await res.json()

    if (!data || !data.rates) {
      throw new Error("Failed to fetch FX rates")
    }

    const targets = [
      "EUR", "GBP", "INR", "PKR", "BDT", "RUB", "TRY", "NGN", "EGP", "MYR", "IDR", "GHS", "KES", "ZAR"
    ]
    
    // Fetch existing rates to preserve manual spread_pct
    const { data: existingRates } = await supabase.from("fx_rates").select("target_currency, spread_pct")
    const spreadMap = new Map(existingRates?.map((r: any) => [r.target_currency, r.spread_pct]) || [])

    const upserts = []

    for (const target of targets) {
      const rate = data.rates[target]
      if (!rate) continue
      upserts.push({
        base_currency: "USD",
        target_currency: target,
        rate,
        spread_pct: spreadMap.get(target) ?? (target === "NGN" ? 2.0 : 0.0),
        source: "exchangerate-api.com",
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
