import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  console.log('[Edge Function] Request received:', req.method);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('[Edge Function] Initializing Supabase client...');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseKey) {
        console.error('[Edge Function] Supabase config missing');
        throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set');
    }

    const supabaseClient = createClient(supabaseUrl, supabaseKey);

    const headers = Object.fromEntries(req.headers.entries());
    console.log("[Edge Function] Incoming Request Headers:", JSON.stringify(headers));

    const authHeader = req.headers.get('authorization') || ''
    const botKeyHeader = req.headers.get('x-bot-key') || req.headers.get('X-Bot-Key') || ''
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7) : ''
    const botInternalKey = Deno.env.get('BOT_INTERNAL_KEY') || ''
    const usingBotKey = botKeyHeader !== '' && botInternalKey !== '' && botKeyHeader === botInternalKey

    console.log('[Edge Function] Auth check:', { 
      usingBotKey, 
      hasToken: !!token, 
      hasBotKeyHeader: !!botKeyHeader,
      botInternalKeySet: botInternalKey !== ''
    });

    const body = await req.json();
    console.log("[Edge Function] Incoming Request Body:", JSON.stringify(body));
    const { user_id, service_id, link, quantity, promo_code, runs, interval, details } = body;
    const idempotencyKey = req.headers.get('x-idempotency-key') || req.headers.get('X-Idempotency-Key')

    if (!user_id || !service_id || (!link && !details?.username) || !quantity) {
      console.error('[Edge Function] Missing fields:', { user_id, service_id, quantity, link, hasUsername: !!details?.username });
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Missing required fields', 
        code: 'MISSING_FIELDS',
        received: { user_id, service_id, quantity, link, hasUsername: !!details?.username }
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }

    // 0. Check Idempotency
    if (idempotencyKey) {
      const { data: existingKey } = await supabaseClient
        .from('idempotency_keys')
        .select('*')
        .eq('key', idempotencyKey)
        .single()
      
      if (existingKey) {
        return new Response(JSON.stringify(existingKey.response_body), { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: existingKey.status_code || 200
        })
      }
    }

    if (!usingBotKey && !token) {
      console.error('[Edge Function] Unauthorized - No valid token or bot key');
      let errorReason = 'Unauthorized';
      if (botKeyHeader && !botInternalKey) errorReason = 'Server configuration error (BOT_INTERNAL_KEY missing in Supabase)';
      else if (botKeyHeader && botKeyHeader !== botInternalKey) errorReason = 'Invalid bot key';

      return new Response(JSON.stringify({ 
        success: false, 
        error: errorReason, 
        code: 'UNAUTHORIZED' 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 })
    }

    if (!usingBotKey) {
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
    console.log('[Edge Function] Fetching service info for ID:', service_id);
    const { data: service, error: serviceError } = await supabaseClient
      .from('services')
      .select('*, providers:provider_id(*), categories:category_id(*), platforms:platform_id(*)')
      .eq('id', service_id)
      .single()

    if (serviceError || !service) {
      console.error('[Edge Function] Service not found:', serviceError);
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Service not found or inactive', 
        code: 'SERVICE_NOT_FOUND',
        details: serviceError?.message
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 404 })
    }
    console.log('[Edge Function] Service found');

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
            .eq('is_active', true) 
            .single()
        
        if (promo && !promoError) {
            const now = new Date().toISOString()
            const expiresAt = promo.expires_at ? new Date(promo.expires_at).toISOString() : null 

            if (!expiresAt || now <= expiresAt) {
                // Check usage limits
                const [{ count: usesUsages }, { count: usesOrders }] = await Promise.all([
                    supabaseClient.from('promo_usages').select('id', { count: 'exact', head: true }).eq('promo_id', promo.id), 
                    supabaseClient.from('orders').select('id', { count: 'exact', head: true }).eq('promo_code', promo_code)
                ])
                
                const totalUses = (usesUsages || 0) + (usesOrders || 0)
                
                if (!promo.max_uses || totalUses < promo.max_uses) {
                    // Check per-user limit
                    const [{ count: userUsesUsages }, { count: userUsesOrders }] = await Promise.all([
                        supabaseClient.from('promo_usages').select('id', { count: 'exact', head: true }).eq('user_id', user_id).eq('promo_id', promo.id),
                        supabaseClient.from('orders').select('id', { count: 'exact', head: true }).eq('user_id', user_id).eq('promo_code', promo_code)
                    ])
                    
                    const totalUserUses = (userUsesUsages || 0) + (userUsesOrders || 0)
                    
                    if (!promo.per_user_limit || totalUserUses < promo.per_user_limit) {
                        if (promo.type === 'percent') { 
                            discountAmountUSD = costUSD * (promo.discount_value / 100)
                            finalCostUSD = costUSD - discountAmountUSD
                        } else if (promo.type === 'fixed') {
                            discountAmountUSD = Math.min(costUSD, promo.discount_value)
                            finalCostUSD = costUSD - discountAmountUSD
                        }
                    }
                }
            }
        }
    }

    // Round to 6 decimal places for DB compatibility (NUMERIC(15,6))
    const baseCostUSDRounded = Math.round(((rate / 1000) * totalQuantity) * 1000000) / 1000000
    const discountAmountUSDRounded = Math.round(discountAmountUSD * 1000000) / 1000000
    const finalCostUSDRounded = Math.round(finalCostUSD * 1000000) / 1000000
    
    // Calculate User Charge (Apply FX if needed)
    let finalCharge = finalCostUSD
    if (user.currency !== 'USD') {
        // Apply exchange rate and spread
        // exchangeRate is target/USD (e.g. 1 USD = 0.92 EUR)
        // finalCharge (EUR) = USD * rate * (1 + spread)
        finalCharge = finalCostUSD * exchangeRate * (1 + (spreadPct / 100))
    }
    const finalChargeRounded = Math.round(finalCharge * 1000000) / 1000000

    // 5. Create Order Atomically FIRST (Reserve Balance)
    console.log('[Edge Function] Creating order atomically...');
    const { data: orderId, error: createError } = await supabaseClient.rpc('create_order_atomic', {
        p_user_id: user_id,
        p_service_id: service_id,
        p_quantity: totalQuantity,
        p_charge: finalChargeRounded,
        p_charge_usd: finalCostUSDRounded,
        p_cost: baseCostUSDRounded,
        p_currency: user.currency || 'USD',
        p_link: link,
        p_details: details,
        p_promo_code: discountAmountUSDRounded > 0 ? promo_code : null,
        p_discount_amount: discountAmountUSDRounded,
        p_drip: runs ? { runs, interval, quantity_per_run: quantity } : null
    });

    if (createError) {
        console.error('[Edge Function] RPC Error during order creation:', createError);
        
        // Calculate current balance in user currency for friendly error message
        let currentBalanceUser = user.balance;
        if (user.currency !== 'USD') {
            currentBalanceUser = user.balance * exchangeRate; // Use raw rate for balance display
        }
        const currentBalanceRounded = Math.round(currentBalanceUser * 100) / 100;
        const finalChargeUserRounded = Math.round(finalCharge * 100) / 100;

        return new Response(JSON.stringify({ 
            success: false, 
            error: createError.message === 'INSUFFICIENT_BALANCE' ? 'Insufficient balance' : 'Failed to create order', 
            code: createError.message === 'INSUFFICIENT_BALANCE' ? 'INSUFFICIENT_BALANCE' : 'ORDER_CREATION_FAILED',
            required: finalChargeUserRounded,
            current: currentBalanceRounded,
            currency: user.currency || 'USD'
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
    }
    console.log('[Edge Function] Order created successfully:', orderId);

    // 6. Place Order with Provider
    let providerOrderId = null;
    let orderStatus = 'pending';
    let providerResponse = null;

    if (service.providers) {
        try {
            const provider = service.providers;
            const apiUrl = provider.api_url;
            const apiKey = provider.api_key;
            
            if (!apiUrl || !apiKey) {
                throw new Error('Provider API URL or Key missing');
            }

            const payload = new URLSearchParams();
            payload.append('key', apiKey);
            payload.append('action', 'add');
            payload.append('service', service.provider_service_id);
            if (link) payload.append('link', link);
            payload.append('quantity', quantity.toString());
            if (runs) payload.append('runs', runs.toString());
            if (interval) payload.append('interval', interval.toString());

            if (details && typeof details === 'object') {
                for (const [key, value] of Object.entries(details)) {
                    if (value !== undefined && value !== null) {
                        payload.append(key, value.toString());
                    }
                }
            }

            let res = await fetch(apiUrl, {
                method: 'POST',
                body: payload,
            });

            let responseText = await res.text();
            console.log(`Provider Response (${res.status}):`, responseText);

            // Fallback: Try /add endpoint if first attempt fails or returns 404/405
            if (res.status === 404 || res.status === 405 || responseText.includes('action_not_found')) {
                try {
                    const u = new URL(apiUrl);
                    if (!u.pathname.endsWith('/add')) {
                        u.pathname += u.pathname.endsWith('/') ? 'add' : '/add';
                    }
                    console.log(`Trying fallback URL: ${u.toString()}`);
                    const fallbackRes = await fetch(u.toString(), {
                        method: 'POST',
                        body: payload,
                    });
                    const fallbackText = await fallbackRes.text();
                    if (fallbackRes.ok) {
                        res = fallbackRes;
                        responseText = fallbackText;
                        console.log(`Fallback Success (${res.status}):`, responseText);
                    }
                } catch (fallbackErr) {
                    console.error("Fallback attempt failed:", fallbackErr);
                }
            }

            try {
                providerResponse = JSON.parse(responseText);
            } catch (parseErr) {
                console.error("Failed to parse provider response as JSON:", responseText);
                throw new Error(`Provider returned invalid JSON (Status ${res.status})`);
            }
            
            const loggedParams = Object.fromEntries(payload)
            if ('key' in loggedParams) {
              loggedParams['key'] = '***'
            }
            
            if (providerResponse.order || providerResponse.order_id || providerResponse.id) {
                providerOrderId = String(providerResponse.order || providerResponse.order_id || providerResponse.id);
                orderStatus = 'processing';
            } else if (providerResponse.error) {
                 throw new Error(providerResponse.error);
            } else {
                 throw new Error('Unknown provider response format');
            }

            // Update order with provider info
            await supabaseClient.from('orders').update({
                provider_order_id: providerOrderId,
                status: orderStatus,
                updated_at: new Date().toISOString()
            }).eq('id', orderId);

            // Log provider response
            await supabaseClient.from('private.provider_logs').insert({
                provider_id: provider.id,
                order_id: orderId,
                request: { url: apiUrl, params: loggedParams },
                response: providerResponse,
                status_code: res.status
            });

            // Log Promo Usage if applied
            if (discountAmountUSD > 0 && promo_code) {
                try {
                    const { data: promo } = await supabaseClient.from('promos').select('id').eq('code', promo_code).single();
                    if (promo) {
                        await supabaseClient.from('promo_usages').insert({
                            promo_id: promo.id,
                            user_id: user_id,
                            order_id: orderId
                        });
                    }
                } catch (promoLogErr) {
                    console.error('[Edge Function] Failed to log promo usage:', promoLogErr);
                }
            }

            // Notification
            try {
                await supabaseClient.from('notifications').insert({
                    user_id,
                    type: 'order_status',
                    payload: {
                        order_id: orderId,
                        status: orderStatus,
                        service_name: service.name || 'Service',
                        quantity: totalQuantity,
                        charge: finalChargeRounded,
                        currency: user.currency || 'USD'
                    },
                    status: 'queued'
                });
            } catch (notifErr) {
                console.error('[Edge Function] Failed to insert notification:', notifErr);
            }

            const finalResponse = { 
                success: true, 
                order_id: orderId, 
                order: {
                    id: orderId,
                    status: orderStatus
                },
                provider_order_id: providerOrderId,
                charge: finalChargeRounded,
                currency: user.currency || 'USD'
            };

            // Store Idempotency Key
            if (idempotencyKey) {
                await supabaseClient.from('idempotency_keys').insert({
                    key: idempotencyKey,
                    user_id,
                    response_body: finalResponse,
                    status_code: 200
                });
            }

            return new Response(JSON.stringify(finalResponse), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

        } catch (e) {
            console.error("Provider Error, refunding...", e);
            const errorMessage = e instanceof Error ? e.message : String(e);

            // ATOMIC REFUND and Status Update
            await supabaseClient.rpc('sync_order_status', {
                p_order_id: orderId,
                p_new_status: 'failed',
                p_remains: totalQuantity,
                p_start_count: 0,
                p_refund_amount: finalChargeRounded,
                p_refund_reason: `Provider Error: ${errorMessage}`,
                p_cost: 0
            });

            const errorResponse = { success: false, error: errorMessage, code: 'ORDER_FAILED' };
            
            if (idempotencyKey) {
                await supabaseClient.from('idempotency_keys').insert({
                    key: idempotencyKey,
                    user_id,
                    response_body: errorResponse,
                    status_code: 400
                });
            }

            return new Response(JSON.stringify(errorResponse), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
        }
    } else {
        // Handle services without providers
        const { data: orderId, error: createError } = await supabaseClient.rpc('create_order_atomic', {
            p_user_id: user_id,
            p_service_id: service_id,
            p_quantity: totalQuantity,
            p_charge: finalChargeRounded,
            p_charge_usd: finalCostUSDRounded,
            p_cost: baseCostUSDRounded,
            p_currency: user.currency || 'USD',
            p_link: link,
            p_details: details,
            p_promo_code: discountAmountUSDRounded > 0 ? promo_code : null,
            p_discount_amount: discountAmountUSDRounded,
            p_drip: runs ? { runs, interval, quantity_per_run: quantity } : null
        });

        if (createError) {
            return new Response(JSON.stringify({ success: false, error: createError.message || 'Failed to create order', code: 'ORDER_CREATION_FAILED' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
        }

        const finalResponse = { 
            success: true, 
            order_id: orderId,
            charge: finalChargeRounded,
            currency: user.currency || 'USD'
        };
        if (idempotencyKey) {
            await supabaseClient.from('idempotency_keys').insert({ key: idempotencyKey, user_id, response_body: finalResponse, status_code: 200 });
        }
        return new Response(JSON.stringify(finalResponse), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

  } catch (error) {
    const errorId = crypto.randomUUID().slice(0, 8)
    console.error(`[Error-${errorId}] General Edge Function Error:`, error)
    if (error instanceof Error) {
        console.error(`[Error-${errorId}] Stack:`, error.stack);
    }
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error),
        code: (error as any).code || 'INTERNAL_ERROR',
        digest: errorId,
        stack: error instanceof Error ? error.stack : undefined
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
