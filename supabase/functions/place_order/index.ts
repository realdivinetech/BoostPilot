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

    // 0. Check Idempotency - must use maybeSingle() not single()
    if (idempotencyKey) {
      try {
        const { data: existingRecord, error: lookupError } = await supabaseClient
          .from('idempotency_keys')
          .select('response_body, status_code')
          .eq('key', idempotencyKey)
          .maybeSingle();
        
        if (lookupError && lookupError.code !== 'PGRST116') { // Not "no rows"
          console.error('[Edge Function] Idempotency lookup error:', lookupError);
        }
        
        if (existingRecord) {
          console.log('[Edge Function] Returning cached response for idempotency key:', idempotencyKey);
          return new Response(JSON.stringify(existingRecord.response_body), { 
            headers: { ...corsHeaders, 'Content-Type': 'application/json', 'x-idempotent-replay': 'true' },
            status: existingRecord.status_code || 200
          });
        }
      } catch (error) {
        console.error('[Edge Function] Idempotency check failed:', error);
        // Don't block request - continue processing
      }
    }

    // AUTHENTICATION: Bot key OR Bearer token (but not both)
    let authenticatedUserId: string | null = null;

    if (botKeyHeader) {
      // Bot authentication path
      if (!botInternalKey) {
        console.error('[Edge Function] BOT_INTERNAL_KEY not configured');
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Server configuration error',
          code: 'CONFIG_ERROR'
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
      }
      
      if (botKeyHeader !== botInternalKey) {
        console.error('[Edge Function] Invalid bot key provided');
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Invalid bot key',
          code: 'INVALID_BOT_KEY' 
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 });
      }
      
      // Bot key is valid
      authenticatedUserId = user_id;
      if (!authenticatedUserId) {
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'user_id required for bot requests',
          code: 'MISSING_USER_ID'
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
      }
      
      console.log('[Edge Function] Authenticated as bot for user:', authenticatedUserId);
    } else if (token) {
      // Bearer token authentication path
      try {
        const { data, error: authErr } = await supabaseClient.auth.getUser(token as any);
        if (authErr || !data?.user?.id) {
          console.error('[Edge Function] Token validation failed:', authErr?.message);
          return new Response(JSON.stringify({ 
            success: false, 
            error: 'Invalid or expired token',
            code: 'INVALID_TOKEN'
          }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 });
        }
        
        authenticatedUserId = data.user.id;
        
        // Verify user isn't placing order for someone else
        if (String(authenticatedUserId) !== String(user_id)) {
          console.error('[Edge Function] User attempting to place order for different user');
          return new Response(JSON.stringify({ 
            success: false, 
            error: 'Cannot place order for another user',
            code: 'FORBIDDEN'
          }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 });
        }
        
        console.log('[Edge Function] Authenticated via token for user:', authenticatedUserId);
      } catch (authError) {
        console.error('[Edge Function] Auth validation error:', authError);
        return new Response(JSON.stringify({ 
          success: false, 
          error: 'Authentication failed',
          code: 'AUTH_ERROR'
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 });
      }
    } else {
      // No authentication provided
      console.error('[Edge Function] No authentication provided');
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Missing authentication (bot key or bearer token)',
        code: 'UNAUTHORIZED' 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 });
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

    // 1a. Validate Service, Category, Platform, and Provider Status
    if (!service.is_active) {
        return new Response(JSON.stringify({ success: false, error: 'Service is currently unavailable', code: 'SERVICE_INACTIVE' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }
    if (service.categories && !service.categories.is_active) {
        return new Response(JSON.stringify({ success: false, error: 'Category is currently unavailable', code: 'CATEGORY_INACTIVE' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }
    if (service.platforms && !service.platforms.is_active) {
        return new Response(JSON.stringify({ success: false, error: 'Platform is currently unavailable', code: 'PLATFORM_INACTIVE' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }
    if (service.providers && service.providers.status === 'down') {
        return new Response(JSON.stringify({ 
            success: false, 
            error: 'This service is currently unavailable. Please try another service or check back later.', 
            code: 'PROVIDER_DOWN' 
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 503 })
    }

    console.log('[Edge Function] Service validated');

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

    // 3.5 Check for Incomplete Orders on Same Link (Link Exclusivity)
    const effectiveLink = link || details?.username || ''
    if (effectiveLink) {
      const { data: existingOrders, error: existingError } = await supabaseClient
        .from('orders')
        .select('id, status, service_id, link')
        .eq('user_id', user_id)
        .eq('link', effectiveLink)
        .in('status', ['pending', 'processing', 'partial'])
        .limit(1)
      
      if (!existingError && existingOrders && existingOrders.length > 0) {
        console.log('[Edge Function] Link exclusivity violation:', {
          userId: user_id,
          link: effectiveLink,
          existingOrderId: existingOrders[0].id,
          existingStatus: existingOrders[0].status
        })
        
        return new Response(JSON.stringify({ 
          success: false, 
          error: `You have an incomplete order on this link. Status: ${existingOrders[0].status}. Please wait for it to complete before placing a new order.`,
          code: 'LINK_EXCLUSIVITY_VIOLATION',
          existingOrderId: existingOrders[0].id,
          existingStatus: existingOrders[0].status
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 })
      }
    }

    // 4. Calculate Cost
    const providerRate = service.rate_per_1000_base
    let userRate = providerRate
    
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
        userRate = providerRate * (1 + (markup / 100))
    }

    // Convert to User Currency
    let exchangeRate = 1.0
    let spreadPct = 0.0
    if (user.currency !== 'USD') {
        const { data: fx, error: fxError } = await supabaseClient
            .from('fx_rates')
            .select('rate, spread_pct')
            .eq('target_currency', user.currency)
            .single()
        if (!fx || fxError) {
            console.error('[Edge Function] FX rate not found for currency:', user.currency, fxError);
            return new Response(JSON.stringify({ 
                success: false, 
                error: `Exchange rate not available for ${user.currency}. Please contact support.`, 
                code: 'FX_RATE_UNAVAILABLE',
                currency: user.currency
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
        }
        exchangeRate = fx.rate
        spreadPct = fx.spread_pct || 0.0
    }

    const userCostUSD = (userRate / 1000) * totalQuantity
    let finalUserCostUSD = userCostUSD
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
                        if (promo.type === 'percent') { 
                            discountAmountUSD = userCostUSD * (promo.discount_value / 100)
                            finalUserCostUSD = userCostUSD - discountAmountUSD
                        } else if (promo.type === 'fixed') {
                            discountAmountUSD = Math.min(userCostUSD, promo.discount_value)
                            finalUserCostUSD = userCostUSD - discountAmountUSD
                        }
                    }
                }
            }
        }
    }

    // Round to 6 decimal places for DB compatibility (NUMERIC(15,6))
    const rawProviderCostUSD = Math.round(((providerRate / 1000) * totalQuantity) * 1000000) / 1000000
    const discountAmountUSDRounded = Math.round(discountAmountUSD * 1000000) / 1000000
    const finalUserCostUSDRounded = Math.round(finalUserCostUSD * 1000000) / 1000000
    
    // CRITICAL: Ensure we have finite numbers to prevent database corruption (NaN)
    if (!Number.isFinite(finalUserCostUSDRounded) || !Number.isFinite(rawProviderCostUSD)) {
      console.error('[Edge Function] Non-finite cost calculated:', { finalUserCostUSDRounded, rawProviderCostUSD, totalQuantity, userRate });
      return new Response(JSON.stringify({ 
        success: false, 
        error: 'Invalid order cost calculation', 
        code: 'CALCULATION_ERROR' 
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 })
    }
    
    // Calculate User Charge (Apply FX if needed)
    let finalCharge = finalUserCostUSD
    if (user.currency !== 'USD') {
        // Apply exchange rate and spread
        // exchangeRate is target/USD (e.g. 1 USD = 0.92 EUR)
        // finalCharge (EUR) = USD * rate * (1 + spread)
        finalCharge = finalUserCostUSD * exchangeRate * (1 + (spreadPct / 100))
    }
    const finalChargeRounded = Math.round(finalCharge * 1000000) / 1000000

    // 5. Handle Drip-feed: Create Multiple Scheduled Orders OR Single Order
    if (runs && interval) {
        // DRIP MODE: Create N orders scheduled at intervals
        console.log('[Edge Function] Creating drip-feed orders...', { runs, interval, quantityPerRun: quantity });
        
        const drippedOrderIds: string[] = []
        const now = new Date()
        let lastError: any = null
        
        for (let i = 0; i < runs; i++) {
            // Schedule each order at: now + (i * interval minutes)
            const scheduleTime = new Date(now.getTime() + i * interval * 60 * 1000)
            
            // For drip orders, distribute the total cost across all runs
            const dripCostUSD = userCostUSD
            const dripChargeUSD = finalUserCostUSDRounded / runs
            const dripCharge = finalChargeRounded / runs
            const dripChargeRounded = Math.round(dripCharge * 1000000) / 1000000
            const dripChargeUSDRounded = Math.round(dripChargeUSD * 1000000) / 1000000
            const { data: orderId, error: createError } = await supabaseClient.rpc('create_order_atomic_v2', {
                p_user_id: user_id,
                p_service_id: Number(service_id),
                p_quantity: Math.floor(quantity),
                p_charge: dripChargeRounded,
                p_charge_usd: dripChargeUSDRounded,
                p_cost: Math.round((rawProviderCostUSD / runs) * 1000000) / 1000000,
                p_currency: user.currency || 'USD',
                p_link: link || details?.username || '',
                p_details: details || {},
                p_promo_code: i === 0 && discountAmountUSDRounded > 0 ? promo_code : null, // Apply promo only to first run
                p_discount_amount: i === 0 ? discountAmountUSDRounded : 0, // Apply discount only to first run
                p_drip: {
                    runs: Number(runs),
                    interval: Number(interval),
                    quantity_per_run: Number(quantity),
                    run_number: i + 1,
                    total_runs: runs
                },
                p_schedule_at: scheduleTime.toISOString()
            });
            
            if (createError) {
                console.error(`[Edge Function] Error creating drip order ${i + 1}/${runs}:`, createError);
                lastError = createError
                // CRITICAL: If ANY order fails in drip sequence, stop immediately
                // Do not continue creating remaining orders - this prevents partial fund deduction
                break
            }
            
            if (orderId) {
                drippedOrderIds.push(orderId)
                console.log(`[Edge Function] Created drip order ${i + 1}/${runs}:`, { orderId, scheduleTime: scheduleTime.toISOString() })
                
                // ATOMIC: Record promo usage only on first drip order
                if (i === 0 && discountAmountUSDRounded > 0 && promo_code) {
                    try {
                        const { error: promoUsageError } = await supabaseClient.from('promo_usages').insert({
                            user_id,
                            promo_code,
                            order_id: orderId
                        });
                        
                        if (promoUsageError) {
                            console.error('[Edge Function] Failed to record promo usage for first drip order:', promoUsageError);
                        } else {
                            console.log('[Edge Function] Promo usage recorded for drip order:', { user_id, promo_code, order_id: orderId });
                        }
                    } catch (promoRecordError) {
                        console.error('[Edge Function] Error recording promo usage for drip order:', promoRecordError);
                    }
                }
            }
        }
        
        // If we couldn't create the first order, return error
        if (drippedOrderIds.length === 0) {
            console.error('[Edge Function] Failed to create any drip orders');
            const errMsg = lastError?.message || ''
            const isInsufficient = errMsg.includes('INSUFFICIENT_BALANCE') || (lastError as any).code === 'P0001'
            
            // Calculate current balance in user currency for friendly error message
            let currentBalanceUser = user.balance
            if (user.currency && user.currency !== 'USD') {
                currentBalanceUser = user.balance * exchangeRate * (1 + (spreadPct / 100))
            }
            
            const currentBalanceRounded = Math.round(currentBalanceUser * 100) / 100
            const finalChargeUserRounded = Math.round(finalCharge * 100) / 100
            
            return new Response(JSON.stringify({ 
                success: false, 
                error: isInsufficient ? 'Insufficient balance' : `Failed to create orders: ${errMsg}`, 
                code: isInsufficient ? 'INSUFFICIENT_BALANCE' : 'ORDER_CREATION_FAILED',
                required: finalChargeUserRounded,
                current: currentBalanceRounded,
                currency: user.currency || 'USD',
                details: lastError
            }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: isInsufficient ? 402 : 400 })
        }
        
        // Return success with all drip order IDs
        const finalResponse = { 
            success: true, 
            order_ids: drippedOrderIds, // Multiple orders
            drip_schedule: Array.from({ length: runs }, (_, i) => ({
                run: i + 1,
                order_id: drippedOrderIds[i] || null,
                scheduled_at: new Date(now.getTime() + i * interval * 60 * 1000).toISOString(),
                quantity: quantity
            })),
            charge: finalChargeRounded,
            charge_usd: finalUserCostUSDRounded,
            currency: user.currency || 'USD',
            total_runs: runs,
            interval_minutes: interval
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
    }

    // 5. Create Single Order (Non-Drip Mode)
    console.log('[Edge Function] Creating single order atomically...');
    const { data: orderId, error: createError } = await supabaseClient.rpc('create_order_atomic_v2', {
        p_user_id: user_id,
        p_service_id: Number(service_id),
        p_quantity: Math.floor(totalQuantity),
        p_charge: finalChargeRounded,
        p_charge_usd: finalUserCostUSDRounded,
        p_cost: rawProviderCostUSD,
        p_currency: user.currency || 'USD',
        p_link: link || details?.username || '',
        p_details: details || {},
        p_promo_code: discountAmountUSDRounded > 0 ? promo_code : null,
        p_discount_amount: discountAmountUSDRounded,
        p_drip: null,
        p_schedule_at: null
    });

    if (createError) {
        console.error('[Edge Function] RPC Error during order creation:', createError);
        console.error('[Edge Function] RPC Error Code:', (createError as any).code);
        console.error('[Edge Function] RPC Error Message:', createError.message);
        console.error('[Edge Function] RPC Error Hint:', (createError as any).hint);
        console.error('[Edge Function] RPC Error Details:', (createError as any).details);
        
        const errMsg = createError.message || '';
        const isInsufficient = errMsg.includes('INSUFFICIENT_BALANCE') || (createError as any).code === 'P0001';
        
        // Calculate current balance in user currency for friendly error message
        let currentBalanceUser = user.balance;
        if (user.currency && user.currency !== 'USD') {
            currentBalanceUser = user.balance * exchangeRate * (1 + (spreadPct / 100));
        }
        
        const currentBalanceRounded = Math.round(currentBalanceUser * 100) / 100;
        const finalChargeUserRounded = Math.round(finalCharge * 100) / 100;

        return new Response(JSON.stringify({ 
            success: false, 
            error: isInsufficient ? 'Insufficient balance' : `Failed to create order: ${errMsg}`, 
            code: isInsufficient ? 'INSUFFICIENT_BALANCE' : 'ORDER_CREATION_FAILED',
            required: finalChargeUserRounded,
            current: currentBalanceRounded,
            currency: user.currency || 'USD',
            details: createError
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: isInsufficient ? 402 : 400 });
    }
    console.log('[Edge Function] Order created successfully:', orderId);

    // 5.5 ATOMIC: Record Promo Usage (if promo was applied)
    if (discountAmountUSDRounded > 0 && promo_code) {
        try {
            const { error: promoUsageError } = await supabaseClient.from('promo_usages').insert({
                user_id,
                promo_code,
                order_id: orderId
            });
            
            if (promoUsageError) {
                console.error('[Edge Function] Failed to record promo usage (non-critical):', promoUsageError);
                // Don't fail the order - promo was applied, just logging failed
            } else {
                console.log('[Edge Function] Promo usage recorded:', { user_id, promo_code, order_id: orderId });
            }
        } catch (promoRecordError) {
            console.error('[Edge Function] Error recording promo usage:', promoRecordError);
            // Don't fail the order - continue
        }
    }

    // 6. Place Order with Provider
    let providerOrderId = null;
    let orderStatus = 'pending';
    let providerResponse = null;

    if (service.providers) {
        try {
            const provider = service.providers;
            const apiUrl = provider.api_url;
            const apiKey = provider.api_key;
            
            // PRE-CHECK: Platform Provider Balance
            const providerBalance = Number(provider.balance || 0);
            if (providerBalance < (rawProviderCostUSD)) {
                console.error('[Edge Function] Platform balance too low for provider:', provider.name);
                
                // Create escalation ticket (notification)
                await supabaseClient.from('notifications').insert({
                    user_id: null, // Admin/System notification
                    type: 'admin_alert',
                    payload: {
                        title: 'LOW_PROVIDER_BALANCE_ESCALATION',
                        message: `URGENT: Insufficient platform credit with provider "${provider.name}". Order ${orderId} failed.`,
                        user_id: user_id,
                        service_id: service.id,
                        provider_id: provider.id,
                        requested_quantity: totalQuantity,
                        remaining_credit: providerBalance,
                        required_credit: rawProviderCostUSD
                    },
                    status: 'queued'
                });

                return new Response(JSON.stringify({ 
                    success: false, 
                    error: 'This service is currently not available. Please select another service; this service will be back later. Our admin has been notified.', 
                    code: 'INSUFFICIENT_PROVIDER_BALANCE' 
                }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 503 })
            }

            console.log('[Edge Function] Attempting to place order with provider:', {
                providerId: provider.id,
                providerName: provider.name,
                apiUrl: apiUrl,
                serviceId: service.provider_service_id,
                quantity: quantity
            });

            if (!apiUrl || !apiKey) {
                console.error('[Edge Function] Provider API credentials missing:', { providerId: provider.id });
                throw new Error('Provider API configuration error (URL or Key missing)');
            }

            const effectiveLink = link || details?.username || '';
            
            const payload = new URLSearchParams();
            payload.append('key', apiKey);
            payload.append('action', 'add');
            payload.append('service', service.provider_service_id);
            if (effectiveLink) payload.append('link', effectiveLink);
            payload.append('quantity', quantity.toString());
            if (runs) payload.append('runs', runs.toString());
            if (interval) payload.append('interval', interval.toString());

            if (details && typeof details === 'object') {
                for (const [key, value] of Object.entries(details)) {
                    if (value !== undefined && value !== null && !['link', 'quantity', 'runs', 'interval'].includes(key)) {
                        payload.append(key, value.toString());
                    }
                }
            }

            console.log('[Edge Function] Sending request to provider:', apiUrl);
            
            let res;
            try {
                res = await fetch(apiUrl, {
                    method: 'POST',
                    body: payload,
                    headers: {
                        'User-Agent': 'BoostPilot/1.0',
                    },
                    signal: AbortSignal.timeout(30000) // 30s timeout
                });
            } catch (fetchErr: any) {
                console.error('[Edge Function] Fetch failed:', fetchErr);
                throw new Error(`Connection to provider failed: ${fetchErr.message}`);
            }

            let responseText = await res.text();
            console.log(`[Edge Function] Provider Response (${res.status}):`, responseText);

            // Fallback: Try /add endpoint if first attempt fails or returns 404/405
            if (res.status === 404 || res.status === 405 || responseText.toLowerCase().includes('action_not_found') || responseText.toLowerCase().includes('not found')) {
                try {
                    const u = new URL(apiUrl);
                    if (!u.pathname.endsWith('/add')) {
                        u.pathname += u.pathname.endsWith('/') ? 'add' : '/add';
                        console.log(`Trying fallback URL: ${u.toString()}`);
                        const fallbackRes = await fetch(u.toString(), {
                            method: 'POST',
                            body: payload,
                            headers: { 'User-Agent': 'BoostPilot/1.0' },
                            signal: AbortSignal.timeout(15000)
                        });
                        const fallbackText = await fallbackRes.text();
                        if (fallbackRes.ok && !fallbackText.toLowerCase().includes('error')) {
                            res = fallbackRes;
                            responseText = fallbackText;
                            console.log(`Fallback Success (${res.status}):`, responseText);
                        }
                    }
                } catch (fallbackErr) {
                    console.error("Fallback attempt failed:", fallbackErr);
                }
            }

            try {
                providerResponse = JSON.parse(responseText);
            } catch (parseErr) {
                console.error("Failed to parse provider response as JSON:", responseText);
                // Some providers return just the ID or an error string
                if (responseText && responseText.length < 50 && /^\d+$/.test(responseText.trim())) {
                    providerResponse = { order: responseText.trim() };
                } else {
                    throw new Error(`Provider returned invalid response format (Status ${res.status})`);
                }
            }
            
            const loggedParams = Object.fromEntries(payload)
            if ('key' in loggedParams) {
              loggedParams['key'] = '***'
            }
            
            if (providerResponse.order || providerResponse.order_id || providerResponse.id) {
                providerOrderId = String(providerResponse.order || providerResponse.order_id || providerResponse.id);
                orderStatus = 'processing';
            } else if (providerResponse.error) {
                 const errorMsg = String(providerResponse.error).toLowerCase();
                 const isProviderBalanceIssue = errorMsg.includes('balance') || errorMsg.includes('funds') || errorMsg.includes('money');
                 
                 if (isProviderBalanceIssue) {
                    // Send alert to admin
                    try {
                        await supabaseClient.from('notifications').insert({
                            user_id: null, // Admin/System notification
                            type: 'admin_alert',
                            payload: {
                                title: 'Provider Balance Alert',
                                message: `Provider "${provider.name}" (ID: ${provider.id}) has insufficient balance to process order ${orderId} for service "${service.name}".`,
                                provider_id: provider.id,
                                provider_name: provider.name,
                                service_id: service.id,
                                service_name: service.name,
                                order_id: orderId,
                                error: providerResponse.error
                            },
                            status: 'queued'
                        });
                    } catch (alertErr) {
                        console.error('[Edge Function] Failed to send admin alert:', alertErr);
                    }
                    
                    throw new Error('SERVICE_TEMPORARILY_UNAVAILABLE');
                 }
                 
                 throw new Error(providerResponse.error);
            } else if (providerResponse.errors && Array.isArray(providerResponse.errors)) {
                 throw new Error(providerResponse.errors.join(', '));
            } else {
                 console.error('[Edge Function] Unknown provider response format:', providerResponse);
                 throw new Error('Provider returned an unknown response format');
            }

            // Update order with provider info
            const { error: updateError } = await supabaseClient.from('orders').update({
                provider_order_id: providerOrderId,
                status: orderStatus,
                updated_at: new Date().toISOString()
            }).eq('id', orderId);

            if (updateError) {
                console.error('[Edge Function] Failed to update order with provider info:', updateError);
            }

            // Log provider response
            try {
                await supabaseClient.from('private.provider_logs').insert({
                    provider_id: provider.id,
                    order_id: orderId,
                    request: { url: apiUrl, params: loggedParams },
                    response: providerResponse,
                    status_code: res.status
                });
            } catch (logErr) {
                console.error('[Edge Function] Failed to log provider activity:', logErr);
            }

            // Log Promo Usage if applied
            if (discountAmountUSD > 0 && promo_code) {
                try {
                    await supabaseClient.from('promo_usages').insert({
                        promo_code: promo_code,
                        user_id: user_id
                    });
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
                charge_usd: finalUserCostUSDRounded,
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
            const isEscalation = errorMessage === 'SERVICE_TEMPORARILY_UNAVAILABLE' || errorMessage.toLowerCase().includes('balance') || errorMessage.toLowerCase().includes('funds') || errorMessage.toLowerCase().includes('money');
            const finalErrorMessage = isEscalation
                ? 'This service is currently not available. Please select another service; this service will be back later. Our admin has been notified.' 
                : errorMessage;

            await supabaseClient.rpc('sync_order_status', {
                p_order_id: orderId,
                p_new_status: 'failed',
                p_remains: totalQuantity,
                p_start_count: 0,
                p_refund_amount: finalChargeRounded,
                p_refund_reason: `Provider Error: ${finalErrorMessage}`,
                p_cost: 0
            });

            const errorResponse = { 
                success: false, 
                error: finalErrorMessage, 
                code: errorMessage === 'SERVICE_TEMPORARILY_UNAVAILABLE' ? 'PROVIDER_BALANCE_LOW' : 'ORDER_FAILED' 
            };
            
            // For provider balance issues, return 503 as requested
            const statusCode = errorMessage === 'SERVICE_TEMPORARILY_UNAVAILABLE' ? 503 : 400;
            
            if (idempotencyKey) {
                await supabaseClient.from('idempotency_keys').insert({
                    key: idempotencyKey,
                    user_id,
                    response_body: errorResponse,
                    status_code: statusCode
                });
            }

            return new Response(JSON.stringify(errorResponse), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: statusCode });
        }
    } else {
        // Handle services without providers (Already created above, just return success)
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
