import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

type ApplyPromoRequest = {
  user_id: string
  code: string
}

type ApplyPromoResponse =
  | {
      success: true
      type: "percent" | "fixed"
      discount_value: number
      message?: string
    }
  | {
      success: false
      error: string
      code: Code
    }

type Code =
  | "PROMO_INVALID"
  | "PROMO_INACTIVE"
  | "PROMO_MAX_USES"
  | "PROMO_USER_LIMIT"
  | "USER_NOT_FOUND"
  | "UNKNOWN"

serve(async (req) => {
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
    if (userErr || !userData?.user?.id) {
      return new Response(JSON.stringify({ success: false, error: "Forbidden" }), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 403 })
    }

    const body = (await req.json()) as ApplyPromoRequest
    const { user_id, code } = body

    if (!user_id || !code) {
      return jsonError("PROMO_INVALID", "Missing user_id or code")
    }
    if (String(userData.user.id) !== String(user_id)) {
      return jsonError("PROMO_INVALID", "User mismatch")
    }

    const { data: promo } = await supabase
      .from("promos")
      .select("*")
      .eq("code", code)
      .single()

    if (!promo) {
      return jsonError("PROMO_INVALID", "Invalid promo code")
    }

    if (!promo.is_active) {
      return jsonError("PROMO_INACTIVE", "Promo is not active")
    }

    const now = new Date()
    if (promo.starts_at && new Date(promo.starts_at) > now) {
      return jsonError("PROMO_INACTIVE", "Promo not started")
    }
    if (promo.expires_at && new Date(promo.expires_at) < now) {
      return jsonError("PROMO_INACTIVE", "Promo ended")
    }

    if (promo.max_uses) {
      const { count } = await supabase
        .from("promo_usages")
        .select("id", { count: "exact", head: true })
        .eq("promo_code", code)
      if ((count ?? 0) >= promo.max_uses) {
        return jsonError("PROMO_MAX_USES", "Promo has reached maximum usage")
      }
    }

    const { data: user } = await supabase
      .from("users")
      .select("id")
      .eq("id", user_id)
      .single()

    if (!user) {
      return jsonError("USER_NOT_FOUND", "User not found")
    }

    const perUserLimit = promo.per_user_limit ?? 1
    const { count: userCount } = await supabase
      .from("promo_usages")
      .select("id", { count: "exact", head: true })
      .eq("promo_code", code)
      .eq("user_id", user_id)

    if ((userCount ?? 0) >= perUserLimit) {
      return jsonError("PROMO_USER_LIMIT", "User usage limit reached")
    }

    const resp: ApplyPromoResponse = {
      success: true,
      type: promo.type,
      discount_value: Number(promo.discount_value),
      message:
        promo.type === "percent"
          ? `Applied: ${promo.discount_value}% off`
          : `Applied: $${promo.discount_value} reward`,
    }

    return new Response(JSON.stringify(resp), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    })
  } catch (e) {
    return jsonError("UNKNOWN", e instanceof Error ? e.message : String(e) || "Unknown error")
  }
})

function jsonError(code: Code, error: string) {
  const resp: ApplyPromoResponse = { success: false, error, code }
  return new Response(JSON.stringify(resp), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 400,
  })
}
