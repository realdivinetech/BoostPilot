import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('authorization') || ''
    const botKeyHeader = req.headers.get('x-bot-key') || ''
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7) : ''
    const botInternalKey = Deno.env.get('BOT_INTERNAL_KEY') || ''
    const usingBotKey = botKeyHeader && botInternalKey && botKeyHeader === botInternalKey

    const { user_id, service_id, link, quantity, promo_code, runs, interval, details } = await req.json()

    if (!user_id || !service_id || (!link && !details?.username) || !quantity) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Missing required fields', 
        code: 'MISSING_FIELDS' 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }

    if (!usingBotKey) {
      if (!token) {
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Unauthorized', 
          code: 'UNAUTHORIZED' 
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 })
      }
      const { data: authUser, error: authErr } = await supabaseClient.auth.getUser(token as any)
      if (authErr || !authUser?.user?.id || String(authUser.user.id) !== String(user_id)) {
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Forbidden', 
          code: 'FORBIDDEN' 
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 })
      }
    }

    // 1. Fetch Service Details with Provider Info
    const { data: service, error: serviceError } = await supabaseClient
      .from('services')
      .select('*, providers:provider_id(*), categories:category_id(*), platforms:platform_id(*)')
      .eq('id', service_id)
      .single()

    if (serviceError || !service) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Service not found or inactive', 
        code: 'SERVICE_NOT_FOUND' 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 })
    }

    // 1b. Validate Required Fields
    if (service.required_fields && Array.isArray(service.required_fields)) {
        for (const field of service.required_fields) {
            const val = ['link', 'quantity', 'username'].includes(field) 
                ? (field === 'link' ? link : field === 'quantity' ? quantity : details?.[field])
                : details?.[field]
            
            if (val === undefined || val === null || val === '') {
                const label = service.field_labels?.[field] || field
                return new Response(JSON.stringify({ 
                    success: false, 
                    error: `Field "${label}" is required`, 
                    code: 'REQUIRED_FIELD_MISSING',
                    field: field
                }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
            }
        }
    }

    // 2. Validate Drip-feed
    if (runs || interval) {
        if (!service.has_drip) {
            return new Response(JSON.stringify({ 
                success: false, 
                error: 'Drip-feed is not supported for this service', 
                code: 'DRIP_NOT_SUPPORTED' 
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
        }
        if (!runs || !interval) {
            return new Response(JSON.stringify({ 
                success: false, 
                error: 'Both runs and interval are required for drip-feed', 
                code: 'DRIP_PARAMS_MISSING' 
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
        }
    }

    // 3. Validate Quantity
    const totalQuantity = runs ? quantity * runs : quantity
    if (quantity < service.min_qty || quantity > service.max_qty) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Quantity must be between ${service.min_qty} and ${service.max_qty}`, 
        code: 'INVALID_QUANTITY',
        min: service.min_qty,
        max: service.max_qty
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }

    // 3. Fetch User (Balance & Currency)
    const { data: user, error: userError } = await supabaseClient
      .from('users')
      .select('*')
      .eq('id', user_id)
      .single()

    if (userError || !user) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'User account not found', 
        code: 'USER_NOT_FOUND' 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 })
    }

    // 4. Calculate Cost
    let rate = service.rate_per_1000_base
    
    // Hierarchical markup logic: service > category > platform > provider
    let markup = 0
    if (service.markup_pct && service.markup_pct > 0) {
        markup = service.markup_pct
    } else if (service.categories?.markup_pct && service.categories.markup_pct > 0) {
        markup = service.categories.markup_pct
    } else if (service.platforms?.markup_pct && service.platforms.markup_pct > 0) {
        markup = service.platforms.markup_pct
    } else if (service.providers?.markup_pct && service.providers.markup_pct > 0) {
        markup = service.providers.markup_pct
    }

    if (markup > 0) {
        rate = rate * (1 + (markup / 100))
    }

    // Convert to User Currency
    let exchangeRate = 1.0
    let spreadPct = 0.0
    if (user.currency !== 'USD') {
        const { data: fx } = await supabaseClient
            .from('fx_rates')
            .select('rate, spread_pct')
            .eq('target_currency', user.currency)
            .single()
        if (fx) {
            exchangeRate = fx.rate
            spreadPct = fx.spread_pct || 0.0
        }
    }

    const costUSD = (rate / 1000) * totalQuantity
    let finalCostUSD = costUSD
    let discountAmountUSD = 0

    // 4b. Apply Promo Code
    if (promo_code) {
        const { data: promo, error: promoError } = await supabaseClient
            .from('promos')
            .select('*')
            .eq('code', promo_code)
            .eq('active', true)
            .single()
        
        if (promo && !promoError) {
            const now = new Date().toISOString()
            const startsAt = promo.starts_at ? new Date(promo.starts_at).toISOString() : null
            const endsAt = promo.ends_at ? new Date(promo.ends_at).toISOString() : null

            if ((!startsAt || now >= startsAt) && (!endsAt || now <= endsAt)) {
                // Check usage limits (both promo_usages table and orders table for legacy)
                const [{ count: usesUsages }, { count: usesOrders }] = await Promise.all([
                    supabaseClient.from('promo_usages').select('id', { count: 'exact', head: true }).eq('promo_code', promo_code),
                    supabaseClient.from('orders').select('id', { count: 'exact', head: true }).eq('promo_code', promo_code)
                ])
                
                const totalUses = (usesUsages || 0) + (usesOrders || 0)
                
                if (!promo.max_uses || totalUses < promo.max_uses) {
                    // Check per-user limit
                    const [{ count: userUsesUsages }, { count: userUsesOrders }] = await Promise.all([
                        supabaseClient.from('promo_usages').select('id', { count: 'exact', head: true }).eq('user_id', user_id).eq('promo_code', promo_code),
                        supabaseClient.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', user_id).eq('promo_code', promo_code)
                    ])
                    
                    const totalUserUses = (userUsesUsages || 0) + (userUsesOrders || 0)
                    
                    if (!promo.per_user_limit || totalUserUses < promo.per_user_limit) {
                        if (promo.discount_type === 'percent') {
                            discountAmountUSD = costUSD * (promo.value / 100)
                            finalCostUSD = costUSD - discountAmountUSD
                        } else if (promo.discount_type === 'fixed') {
                            // promo.value is in NGN (base)
                            // Convert NGN discount to USD for logging/calculation
                            const { data: ngnFx } = await supabaseClient
                                .from('fx_rates')
                                .select('rate')
                                .eq('target_currency', 'NGN')
                                .single()
                            const currentNgnRate = ngnFx?.rate || 1500.0
                            discountAmountUSD = Math.min(costUSD, promo.value / currentNgnRate)
                            finalCostUSD = costUSD - discountAmountUSD
                        }
                    }
                }
            }
        }
    }

    // Get NGN Rate for Balance Deduction (Base Storage)
    let ngnRate = 1500.0
    let ngnSpread = 2.0
    const { data: ngnFx } = await supabaseClient
        .from('fx_rates')
        .select('rate, spread_pct')
        .eq('target_currency', 'NGN')
        .single()
    if (ngnFx) {
        ngnRate = ngnFx.rate
        ngnSpread = ngnFx.spread_pct || 0.0
    }

    const costNGN = finalCostUSD * ngnRate * (1 + (ngnSpread / 100))
    const finalCostNGNRounded = Math.ceil(costNGN * 100) / 100

    const finalCostUser = finalCostUSD * exchangeRate
    const finalCostUserRounded = Math.ceil(finalCostUser * 100) / 100
    
    // 5. Check Balance (Balance is stored in NGN)
    if (user.balance < finalCostNGNRounded) {
        return new Response(JSON.stringify({ 
            success: false, 
            error: 'Insufficient balance. Please top up.', 
            code: 'INSUFFICIENT_BALANCE',
            required: finalCostNGNRounded,
            current: user.balance
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }

    // 6. Deduct Balance (Transaction in NGN)
    const { error: balanceError } = await supabaseClient
        .rpc('decrement_balance', { p_user_id: user_id, p_amount: finalCostNGNRounded })

    if (balanceError) {
        return new Response(JSON.stringify({ 
            success: false, 
            error: 'Failed to deduct balance', 
            code: 'BALANCE_DEDUCTION_FAILED',
            details: balanceError.message
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 })
    }

    // 7. Record Transaction
    const { data: transaction, error: txError } = await supabaseClient.from('transactions').insert({
        user_id,
        type: 'order_charge',
        amount: -finalCostNGNRounded,
        currency: 'NGN',
        status: 'success',
        metadata: { 
            service_id, 
            quantity, 
            link, 
            cost_usd: costUSD, 
            final_cost_usd: finalCostUSD,
            cost_ngn: finalCostNGNRounded,
            total_quantity: totalQuantity, 
            runs, 
            interval,
            user_currency: user.currency,
            user_charged_amount: finalCostUserRounded,
            exchange_rate: exchangeRate
        }
    }).select().single()

    if (txError) {
        // Critical error: Balance deducted but transaction failed to log. 
        // In real app, we should refund or have consistency check.
        console.error("Transaction Insert Error", txError)
    }

    // 8. Place Order with Provider
    let providerOrderId = null;
    let orderStatus = 'pending';
    let providerResponse = null;

    if (service.providers) {
        try {
            const provider = service.providers;
            const apiUrl = provider.api_url; // e.g., https://provider.com/api/v2
            const apiKey = provider.api_key;
            
            // Standard SMM Panel API Payload
            const payload = new URLSearchParams();
            payload.append('key', apiKey);
            payload.append('action', 'add');
            payload.append('service', service.provider_service_id);
            if (link) payload.append('link', link);
            payload.append('quantity', quantity.toString());
            if (runs) payload.append('runs', runs.toString());
            if (interval) payload.append('interval', interval.toString());

            // Add dynamic fields
            if (details && typeof details === 'object') {
                for (const [key, value] of Object.entries(details)) {
                    if (value !== undefined && value !== null) {
                        payload.append(key, value.toString());
                    }
                }
            }

            const res = await fetch(apiUrl, {
                method: 'POST',
                body: payload,
            });

            providerResponse = await res.json();
            
            // Log Provider Interaction
            const loggedParams = Object.fromEntries(payload)
            if ('key' in loggedParams) {
              loggedParams['key'] = '***'
            }
            await supabaseClient.from('private.provider_logs').insert({
                provider_id: provider.id,
                request: { url: apiUrl, params: loggedParams },
                response: providerResponse,
                status_code: res.status
            });

            if (providerResponse.order) {
                providerOrderId = providerResponse.order;
                orderStatus = 'processing';
            } else if (providerResponse.error) {
                 throw new Error(providerResponse.error);
            } else {
                 // Fallback if structure is different
                 providerOrderId = providerResponse.id || null;
            }

        } catch (e) {
            console.error("Provider Error", e);
            // Refund User in NGN
            await supabaseClient.rpc('increment_balance', { p_user_id: user_id, p_amount: finalCostNGNRounded });
            await supabaseClient.from('transactions').insert({
                user_id,
                type: 'refund',
                amount: finalCostNGNRounded,
                currency: 'NGN',
                status: 'success',
                metadata: { 
                    reason: 'Provider API Error', 
                    error: e.message,
                    user_currency: user.currency,
                    user_refund_amount: finalCostUserRounded,
                    refund_ngn: finalCostNGNRounded
                }
            });
            
            throw new Error(e.message || 'Unknown provider error');
        }
    }

    // 9. Insert Order Record
    const { data: order, error: orderError } = await supabaseClient.from('orders').insert({
        user_id,
        service_id,
        link,
        quantity: totalQuantity,
        status: orderStatus,
        provider_order_id: providerOrderId,
        cost: (rate / 1000) * totalQuantity, // Base cost from provider rate (USD)
        charge: finalCostNGNRounded, // Final amount charged to user in NGN
        currency: 'NGN',
        promo_code: discountAmountUSD > 0 ? promo_code : null,
        discount_amount: discountAmountUSD,
        drip: runs ? { runs, interval, quantity_per_run: quantity } : null,
        details,
        created_at: new Date().toISOString()
    }).select().single()

    if (orderError) {
        // This is a serious error: money taken, provider maybe called, but order not saved.
        console.error("CRITICAL: Order Insert Error", orderError)
        return new Response(JSON.stringify({ 
            success: false, 
            error: 'Order placed but failed to save record. Please contact support.', 
            code: 'ORDER_SAVE_FAILED',
            details: orderError.message
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 })
    }

    // 10. Log Promo Usage if applied
    if (discountAmountUSD > 0 && promo_code) {
        await supabaseClient.from('promo_usages').insert({
            promo_code: promo_code,
            user_id: user_id,
            order_id: order.id
        });
    }

    return new Response(
      JSON.stringify({ success: true, order }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error("General Edge Function Error:", error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error),
        code: (error as any).code || 'INTERNAL_ERROR'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
