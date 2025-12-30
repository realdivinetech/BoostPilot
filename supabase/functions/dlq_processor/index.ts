import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    // Scan for failed orders to retry provider operations
    const { data: failedOrders } = await supabase
      .from("orders")
      .select("id, user_id, service_id, provider_order_id, status, cost, currency")
      .eq("status", "failed")
      .limit(50)

    const retried: string[] = []

    for (const order of failedOrders ?? []) {
      try {
        // Insert a notification for admin for visibility
        await supabase.from("notifications").insert({
          user_id: order.user_id,
          type: "dlq_attempt",
          payload: { order_id: order.id, when: new Date().toISOString() },
          status: "queued",
        })

        // Attempt retry logic (placeholder)
        const success = Math.random() > 0.7

        if (success) {
          await supabase
            .from("orders")
            .update({ status: "processing", updated_at: new Date().toISOString() })
            .eq("id", order.id)
          retried.push(order.id)
        } else {
          // Escalate after threshold: could track attempts in audit_logs
          await supabase.from("audit_logs").insert({
            actor_type: "system",
            actor_id: "dlq_processor",
            action: "retry_failed",
            entity_type: "order",
            entity_id: order.id,
            after_state: { message: "Retry attempt failed" },
          })
        }
      } catch (e) {
        await supabase.from("audit_logs").insert({
          actor_type: "system",
          actor_id: "dlq_processor",
          action: "retry_exception",
          entity_type: "order",
          entity_id: order.id,
          after_state: { error: String(e) },
        })
      }
    }

    return new Response(JSON.stringify({ success: true, retried }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error instanceof Error ? error.message : String(error) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    })
  }
})

