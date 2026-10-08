import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.0.0"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // This function auto-syncs provider statuses and can issue REFUNDS, so it
  // must never be reachable anonymously. The gateway cannot be relied on for
  // this (verify_jwt: false, and even with JWT verification the public anon key
  // would satisfy it). Require the service-role key, which is exactly the
  // bearer the pg_cron scheduler sends.
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const authorization = req.headers.get('authorization') ?? '';
  if (
    serviceRoleKey.length === 0 ||
    authorization !== `Bearer ${serviceRoleKey}`
  ) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseKey) {
      console.error('[Sync Orders] Missing Supabase environment variables')

      return new Response(JSON.stringify({ error: 'Missing environment variables' }), {
        status: 500,
        headers: corsHeaders,
      })
    }

    const supabaseClient = createClient(supabaseUrl, supabaseKey)

    const isCron = req.headers.get('x-supabase-cron') === 'true'

    // Parse request body for potential notification trigger
    let body: any = null;
    let notificationTrigger = false;
    let mode = 'all';
    const isBacklogClear = req.headers.get('x-sync-priority') === 'backlog';
    
    try {
      body = await req.json();
      if (body?.notification_id || body?.mode === 'notifications_only') {
        notificationTrigger = true;
        mode = 'notifications_only';
      } else if (body?.mode === 'backlog_clear' || isBacklogClear) {
        mode = 'backlog_clear';
        console.log('[Sync Orders] Backlog clear mode - prioritizing unsynced orders');
      }
    } catch (e) {
      // Body might be empty, that's fine
    }

    // 1. Fetch processing or refilling orders with provider info
    // Fetch if NOT a specific notification trigger OR if specifically requested to sync
    let orders = [];
    if (mode === 'all' || !notificationTrigger || isCron || mode === 'backlog_clear') {
      console.log(`[Sync Orders] Fetching orders for provider sync... (isCron: ${isCron}, trigger: ${notificationTrigger}, mode: ${mode})`);
      let query = supabaseClient
        .from('orders')
        .select(`
          id, 
          provider_order_id, 
          refill_id,
          service_id, 
          status, 
          refill_status,
          user_id, 
          cost, 
          charge,
          quantity, 
          remaining,
          start_count,
          currency, 
          is_manual_override,
          last_sync_at,
          services (
            name,
            provider_id,
            providers (
              id,
              name,
              api_url,
              api_key
            )
          )
        `)
        .or('status.in.(pending,processing,refilling,in_progress,partial),refill_status.in.(pending,processing)')
        .not('provider_order_id', 'is', null)
        .eq('is_manual_override', false);

      // For backlog clear mode, prioritize never-synced orders
      if (mode === 'backlog_clear') {
        query = query.is('last_sync_at', 'is', null).limit(100);
        console.log('[Sync Orders] Backlog clear mode - fetching only never-synced orders (limit 100)');
      } else {
        query = query.order('last_sync_at', { ascending: true, nullsFirst: true }).limit(500);
      }

      const { data: fetchedOrders, error: orderError } = await query;

      if (orderError) {
        console.error('[Sync Orders] Error fetching orders:', orderError)
        throw orderError
      }
      orders = fetchedOrders || [];
      console.log(`[Sync Orders] Found ${orders.length} orders to sync (Mode: ${mode})`);
    } else {
      console.log('[Sync Orders] Triggered by notification, skipping provider sync');
    }
    
    // 1b. Pre-fetch User Data and FX Rates for notifications
    const userIds = orders && orders.length > 0 ? [...new Set(orders.map(o => o.user_id))] : [];

    
    // 2. Process all 'queued' notifications (including those from triggers)
    // We do this BEFORE returning if no orders, so notifications still go out
    const botToken = Deno.env.get('BOT_TOKEN')
    
    // If we have a specific notification_id, prioritize it or only process that one
    const notificationId = body?.notification_id;
    let notifQuery = supabaseClient
      .from('notifications')
      .select('*, users(telegram_id, currency)')
      .eq('status', 'queued');
    
    if (notificationId) {
      notifQuery = notifQuery.eq('id', notificationId);
    } else {
      notifQuery = notifQuery.limit(100);
    }

    const { data: queuedNotifications } = await notifQuery;

    if (queuedNotifications && queuedNotifications.length > 0) {
      console.log(`[Sync Orders] Processing ${queuedNotifications.length} queued notifications`);
      
      for (const notif of queuedNotifications) {
        try {
          const userData = notif.users;
          if (userData?.telegram_id && botToken) {
            const payload = notif.payload;
            const type = notif.type;
            let message = '';

            if (type === 'order_status') {
              const status = payload.status;
              const serviceName = payload.service_name || 'Service';
              const orderId = payload.order_id;
              const quantity = payload.quantity;
              const charge = payload.charge || 0;
              const currency = payload.currency || 'USD';

              const statusEmoji = {
                'completed': '✅'
              }[status] || 'ℹ️';

              if (status === 'completed') {
                message = `🎉 *Order Completed!*\n\n` +
                  `Your order for *${serviceName}* is now finished.\n\n` +
                  `🆔 ID: \`${String(orderId).split('-')[0]}\`\n` +
                  `🔢 Quantity: ${quantity}\n` +
                  `✅ Status: COMPLETED\n\n` +
                  `Thank you for choosing BoostPilot! 🚀`;
              } else {
                // Skip notifications for other statuses as per user request
                console.log(`[Sync Orders] Skipping notification for status: ${status}`);
                await supabaseClient.from('notifications').delete().eq('id', notif.id);
                continue;
              }
            } else if (type === 'deposit_success') {
              // Use converted (local) amount and currency if available for better display accuracy
              const amount = payload.converted_amount || payload.amount || 0;
              const currency = payload.converted_currency || payload.currency || 'USD';
              const reference = payload.reference || 'N/A';
              message = `💰 *Deposit Successful!*\n\n` +
                `Your deposit has been processed and your balance updated.\n\n` +
                `💵 Amount: *${currency} ${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}*\n` +
                `🆔 Reference: \`${reference}\`\n\n` +
                `Thank you for topping up! 🚀`;
            } else if (type === 'large_deposit') {
              const amount = payload.amount || 0;
              const reference = payload.reference || 'N/A';
              message = `⚠️ *Large Deposit Detected*\n\n` +
                `A deposit of *$${Number(amount).toFixed(2)}* has been received.\n` +
                `Reference: \`${reference}\`\n` +
                `Time: ${new Date().toLocaleString()}`;
            }

            if (message) {
              const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: userData.telegram_id,
                  text: message,
                  parse_mode: 'Markdown'
                })
              });

              if (tgRes.ok) {
                await supabaseClient.from('notifications').delete().eq('id', notif.id);
              } else {
                const errText = await tgRes.text();
                console.error(`[Sync Orders] Failed to send queued notification ${notif.id}:`, errText);
              }
            } else {
              await supabaseClient.from('notifications').delete().eq('id', notif.id);
            }
          } else {
            await supabaseClient.from('notifications').delete().eq('id', notif.id);
          }
        } catch (err) {
          console.error(`[Sync Orders] Error processing notification ${notif.id}:`, err);
        }
      }
    }

    if (!orders || orders.length === 0) {
        return new Response(JSON.stringify({ message: 'No orders to sync', notifications_processed: queuedNotifications?.length || 0, checked_orders: 0 }), { headers: corsHeaders })
    }

    console.log(`[Sync Orders] Total orders fetched for sync: ${orders.length}`);

    const { data: usersData } = await supabaseClient
      .from('users')
      .select('id, telegram_id, currency')
      .in('id', userIds);
    
    const userMap = new Map(usersData?.map(u => [u.id, u]) || []);
    const { data: fxRates } = await supabaseClient.from('fx_rates').select('target_currency, rate, spread_pct');
    const fxMap = new Map(fxRates?.map(fx => [fx.target_currency, fx]) || []);

    // 3. Group orders by provider
    const providerOrders = new Map<string, { provider: any, orders: any[] }>()
    
    for (const order of orders) {
      const provider = (order.services as any)?.providers || order.services?.providers
      if (!provider || !provider.api_url || !provider.api_key) {
        console.warn(`[Sync Orders] Order ${order.id} missing provider info`);
        continue
      }
      
      const providerId = String(provider.id)
      if (!providerOrders.has(providerId)) {
        providerOrders.set(providerId, { provider, orders: [] })
      }
      providerOrders.get(providerId)!.orders.push(order)
    }

    const updates = []

    // 4. Process each provider's orders
    for (const [providerId, { provider, orders: groupOrders }] of providerOrders) {
      try {
        // A. Handle Bulk Status Polling
        const statusOrders = groupOrders.filter(o => ['pending', 'processing', 'in_progress', 'awaiting', 'refilling', 'refill', 'partial'].includes(String(o.status || '').toLowerCase()));
        if (statusOrders.length > 0) {
          const orderIds = statusOrders.map(o => o.provider_order_id).join(',')
          
          const payload = new URLSearchParams()
          payload.append('key', provider.api_key)
          payload.append('action', 'status')
          payload.append('orders', orderIds)

          let res = await fetch(provider.api_url, { method: 'POST', body: payload })
          let responseText = await res.text()
          
          // Fallback for v2 path-based API (/status)
          if (res.status === 404 || res.status === 405 || responseText.includes('action_not_found')) {
            try {
              const u = new URL(provider.api_url)
              if (!u.pathname.endsWith('/status')) {
                u.pathname += u.pathname.endsWith('/') ? 'status' : '/status'
              }
              const fallbackRes = await fetch(u.toString(), { method: 'POST', body: payload })
              if (fallbackRes.ok) {
                res = fallbackRes
                responseText = await res.text()
              }
            } catch (e) {
              console.error(`Status fallback failed for ${provider.api_url}:`, e)
            }
          }

          let statusData
          try {
            statusData = JSON.parse(responseText)
          } catch (e) {
            console.error(`Failed to parse status response from ${provider.api_url}:`, responseText)
            continue
          }
          
          if (statusData && !statusData.error) {
            const normalizedStatusData = statusData?.data ?? statusData

            const getOrderObjectForId = (obj: any, targetId: string) => {
              if (!obj || typeof obj !== 'object') return null
              if (obj.order && String(obj.order) === targetId) return obj
              if (obj.order_id && String(obj.order_id) === targetId) return obj
              if (obj.id && String(obj.id) === targetId) return obj
              return null
            }

            const getStatus = (id: string) => {
              const targetId = String(id)

              if (Array.isArray(normalizedStatusData)) {
                return normalizedStatusData.find((item: any) => {
                  const itemId = String(item?.order ?? item?.id ?? item?.order_id ?? '')
                  return itemId === targetId
                })
              }

              if (normalizedStatusData && typeof normalizedStatusData === 'object') {
                // 1. If this is a direct order object for a single order
                const directOrder = getOrderObjectForId(normalizedStatusData, targetId)
                if (directOrder) return directOrder

                // 2. If it is an object indexed by order IDs
                const direct = normalizedStatusData[targetId] || normalizedStatusData[String(Number(targetId))]
                if (direct) return direct

                // 3. If it has nested order map in orders / data / result
                const nested = normalizedStatusData.orders ?? normalizedStatusData.data ?? normalizedStatusData.result
                if (nested && Array.isArray(nested)) {
                  return nested.find((item: any) => {
                    const itemId = String(item?.order ?? item?.id ?? item?.order_id ?? '')
                    return itemId === targetId
                  })
                }
                if (nested && nested[targetId]) return nested[targetId]

                // 4. fallback: by key
                for (const [key, value] of Object.entries(normalizedStatusData)) {
                  if (String(key) === targetId) return value
                }

                // 5. Last resort: if object looks like a status object itself (no nested order collection)
                if (!('orders' in normalizedStatusData) && !('data' in normalizedStatusData) && !('result' in normalizedStatusData)) {
                  if ('status' in normalizedStatusData || 'order_status' in normalizedStatusData || 'state' in normalizedStatusData) {
                    return normalizedStatusData
                  }
                }
              }

              return null
            }

            for (const order of statusOrders) {
              const providerStatus = getStatus(order.provider_order_id)
              
              if (!providerStatus) {
                // If not found in bulk status, we should still update last_sync_at to avoid getting stuck
                await supabaseClient.from('orders').update({ last_sync_at: new Date().toISOString() }).eq('id', order.id);
                console.warn(`[Sync Orders] No status found for provider order ${order.provider_order_id} (Order ID: ${order.id})`);
                continue
              }
              
              if (providerStatus.error) {
                const lowerError = String(providerStatus.error).toLowerCase();
                const isPermanentError = lowerError.includes('not found') || lowerError.includes('missing') || lowerError.includes('invalid order');
                
                if (isPermanentError) {
                  console.error(`[Sync Orders] Permanent provider error for order ${order.id}: ${providerStatus.error}. Marking as failed.`);
                  await supabaseClient.rpc('sync_order_status', {
                    p_order_id: order.id,
                    p_new_status: 'failed',
                    p_remains: order.quantity || 0,
                    p_start_count: order.start_count || 0,
                    p_refund_amount: order.charge || 0,
                    p_refund_reason: `Provider error: ${providerStatus.error}`,
                    p_cost: 0
                  });
                } else {
                  await supabaseClient.from('orders').update({ last_sync_at: new Date().toISOString() }).eq('id', order.id);
                  console.error(`[Sync Orders] Provider error for order ${order.provider_order_id}: ${providerStatus.error}`);
                }
                continue
              }

                            let rawStatusSource = providerStatus.status ?? providerStatus.order_status ?? providerStatus.state ?? providerStatus.status_text ?? providerStatus.status_description ?? '';
              if (rawStatusSource === null || rawStatusSource === undefined) rawStatusSource = '';
              if (typeof rawStatusSource === 'object') rawStatusSource = JSON.stringify(rawStatusSource);
              rawStatusSource = String(rawStatusSource).trim();
              const rawStatus = rawStatusSource.toLowerCase().replace(/[^a-z0-9]/g, '');
              let newStatus = order.status

              console.log(`[Sync Orders] Processing provider order ${order.provider_order_id} for order ${order.id}. Raw status: "${rawStatusSource}", Normalized: "${rawStatus}", Remains: ${providerStatus.remains}, Start: ${providerStatus.start_count}, Full response: ${JSON.stringify(providerStatus)}`);

              // 2. Map Counts (Enhanced field detection) - MOVED BEFORE STATUS MAPPING
              const remainsCount = (providerStatus.remains !== undefined && !isNaN(Number(providerStatus.remains))) ? Math.floor(Number(providerStatus.remains)) :
                (providerStatus.remaining !== undefined && !isNaN(Number(providerStatus.remaining))) ? Math.floor(Number(providerStatus.remaining)) :
                (providerStatus.left !== undefined && !isNaN(Number(providerStatus.left))) ? Math.floor(Number(providerStatus.left)) :
                (providerStatus.remains_count !== undefined && !isNaN(Number(providerStatus.remains_count))) ? Math.floor(Number(providerStatus.remains_count)) : undefined

              let startCount = (providerStatus.start_count !== undefined && !isNaN(Number(providerStatus.start_count))) ? Math.floor(Number(providerStatus.start_count)) :
                (providerStatus.start_at !== undefined && !isNaN(Number(providerStatus.start_at))) ? Math.floor(Number(providerStatus.start_at)) :
                (providerStatus.start_count_actual !== undefined && !isNaN(Number(providerStatus.start_count_actual))) ? Math.floor(Number(providerStatus.start_count_actual)) :
                (providerStatus.starting_at !== undefined && !isNaN(Number(providerStatus.starting_at))) ? Math.floor(Number(providerStatus.starting_at)) :
                (providerStatus.start_at_actual !== undefined && !isNaN(Number(providerStatus.start_at_actual))) ? Math.floor(Number(providerStatus.start_at_actual)) : undefined

              // 1. Map Status - Simplified to mirror provider status more accurately
              // First, try to match exact status values that we know
              const lowerRawStatus = rawStatusSource.toLowerCase();

              // Direct mapping for common statuses
              if (lowerRawStatus.includes('completed') || lowerRawStatus.includes('finished') || lowerRawStatus.includes('success') || lowerRawStatus.includes('delivered') || lowerRawStatus.includes('fulfilled') || rawStatus === '1' || rawStatus === '100') {
                newStatus = 'completed';
              } else if (lowerRawStatus.includes('partial') || rawStatus === '50') {
                newStatus = 'partial';
              } else if (lowerRawStatus.includes('cancelled') || lowerRawStatus.includes('canceled') || lowerRawStatus.includes('rejected') || lowerRawStatus.includes('refunded') || lowerRawStatus.includes('expired') || lowerRawStatus.includes('voided') || rawStatus === '2') {
                // Map cancellation/refund related statuses appropriately
                if (lowerRawStatus.includes('refunded')) {
                  newStatus = 'refunded';
                } else if (lowerRawStatus.includes('cancelled') || lowerRawStatus.includes('canceled')) {
                  newStatus = 'cancelled';
                } else {
                  newStatus = 'failed';
                }
              } else if (lowerRawStatus.includes('pending') || lowerRawStatus.includes('queued') || lowerRawStatus.includes('awaiting') || lowerRawStatus.includes('ready') || rawStatus === '0') {
                // Keep pending/queued as pending to match provider exactly
                newStatus = 'pending';
              } else if (lowerRawStatus.includes('processing') || lowerRawStatus.includes('in progress') || lowerRawStatus.includes('running') || lowerRawStatus.includes('active') || lowerRawStatus.includes('started')) {
                newStatus = 'processing';
              } else if (lowerRawStatus.includes('in_progress') || lowerRawStatus.includes('inprogress')) {
                newStatus = 'in_progress';
              } else {
                // For unknown statuses, preserve the original status if it's a valid order_status enum
                const validStatuses = ['pending', 'processing', 'in_progress', 'completed', 'partial', 'cancelled', 'refunded', 'failed'];
                if (validStatuses.includes(lowerRawStatus)) {
                  newStatus = lowerRawStatus as any;
                } else {
                  console.log(`[Sync Orders] Unknown status received from provider for order ${order.id}: ${rawStatusSource}`);
                  // Still apply the safety fallback for remains = 0
                  if (remainsCount === 0) {
                    console.log(`[Sync Orders] Forcing status to 'completed' for order ${order.id} because remains is 0 despite unknown status`);
                    newStatus = 'completed';
                  }
                }
              }

              // 3. Safety Fallback: If remains is 0 and it's not a terminal status, mark as completed
              if (!['completed', 'partial', 'cancelled', 'refunded', 'failed'].includes(newStatus) && remainsCount === 0) {
                console.log(`[Sync Orders] Order ${order.id} remains is 0, marking as completed (Fallback)`);
                newStatus = 'completed';
              }

              // 4. Force status change to 'completed' if remains is 0, regardless of rawStatus
              if (remainsCount === 0 && (newStatus !== 'completed' && newStatus !== 'partial' && newStatus !== 'cancelled')) {
                console.log(`[Sync Orders] Forcing status 'completed' for order ${order.id} because remains is 0`);
                newStatus = 'completed';
              }

              // Only update start_count if it's currently null or 0, to avoid it being reset to 0 by provider glitches
              if (order.start_count !== null && order.start_count !== 0 && (startCount === 0 || startCount === undefined)) {
                startCount = order.start_count;
              }

              const actualCost = (providerStatus.charge !== undefined && !isNaN(Number(providerStatus.charge))) ? Number(providerStatus.charge) :
                (providerStatus.cost !== undefined && !isNaN(Number(providerStatus.cost))) ? Number(providerStatus.cost) :
                (providerStatus.price !== undefined && !isNaN(Number(providerStatus.price))) ? Number(providerStatus.price) :
                (providerStatus.order_charge !== undefined && !isNaN(Number(providerStatus.order_charge))) ? Number(providerStatus.order_charge) : undefined
              
              const statusChanged = newStatus !== order.status;
              // Only consider counts changed if they are non-zero or status changed
              const countsChanged = (remainsCount !== undefined && remainsCount !== order.remaining) || 
                                   (startCount !== undefined && startCount !== order.start_count);
              const costChanged = actualCost !== undefined && actualCost !== order.cost;

              if (statusChanged || countsChanged || costChanged) {
                console.log(`[Sync Orders] Updating order ${order.id}: status ${order.status} -> ${newStatus}, remains ${order.remaining} -> ${remainsCount}, start ${order.start_count} -> ${startCount}`);
                // Calculate refund amount if terminal and status changed
                let refundAmount = 0;
                if (statusChanged && ['failed', 'cancelled', 'refunded', 'partial'].includes(newStatus)) {
                  refundAmount = Number(order.charge || 0);
                  if (newStatus === 'partial' && remainsCount !== undefined && order.quantity > 0) {
                    const unitPrice = Number(order.charge || 0) / order.quantity;
                    refundAmount = Math.floor(remainsCount * unitPrice * 100) / 100;
                  }
                }

                // Atomic Update and Refund
                const { error: rpcError } = await supabaseClient.rpc('sync_order_status', {
                  p_order_id: order.id,
                  p_new_status: newStatus,
                  p_remains: remainsCount === undefined ? (order.remaining ?? null) : remainsCount,
                  p_start_count: startCount === undefined ? (order.start_count ?? null) : startCount,
                  p_refund_amount: refundAmount,
                  p_refund_reason: `Auto-sync: ${newStatus}`,
                  p_cost: actualCost === undefined ? null : actualCost,
                  p_is_manual_override: false
                });

                if (rpcError) {
                  console.error(`RPC Error syncing order ${order.id}:`, rpcError);
                  continue;
                }
                
                updates.push({ id: order.id, status: newStatus, remains: remainsCount });
              } else {
                // If nothing changed, still update last_sync_at to prevent stuck orders
                await supabaseClient.from('orders').update({ last_sync_at: new Date().toISOString() }).eq('id', order.id);
              }

                // Telegram Notification is now handled by the 'queued' processor at the end of this function
                // which picks up notifications created by the database trigger on order status change.
              }
            }
          }

        // B. Handle Refill Status Polling
        const refillOrders = groupOrders.filter(o => ['pending', 'processing'].includes(o.refill_status) || o.status === 'refilling');
        for (const order of refillOrders) {
          const refillId = order.refill_id;
          if (!refillId) continue;

          const refillPayload = new URLSearchParams()
          refillPayload.append('key', provider.api_key)
          refillPayload.append('action', 'refill_status')
          refillPayload.append('refill', String(refillId))

          const refillRes = await fetch(provider.api_url, { method: 'POST', body: refillPayload })
          const refillText = await refillRes.text()
          let refillData
          try {
            refillData = JSON.parse(refillText)
          } catch (e) {
            console.error(`Failed to parse refill status from ${provider.api_url}:`, refillText)
            continue
          }

          if (refillData && !refillData.error) {
            const rawRefillStatus = (refillData.status || '').toLowerCase();
            let newRefillStatus = order.refill_status;
            
            if (['completed', 'success'].includes(rawRefillStatus)) newRefillStatus = 'completed';
            else if (['rejected', 'failed'].includes(rawRefillStatus)) newRefillStatus = 'rejected';
            else if (['processing', 'inprogress'].includes(rawRefillStatus)) newRefillStatus = 'processing';

            if (newRefillStatus !== order.refill_status) {
              await supabaseClient.rpc('sync_refill_status', {
                p_order_id: order.id,
                p_new_refill_status: newRefillStatus
              });
            }
          }
        }

      } catch (err) {
        console.error(`Failed to sync orders for provider ${providerId}:`, err)
      }
    }

    return new Response(
      JSON.stringify({ success: true, checked_orders: orders.length, updates, notifications_processed: queuedNotifications?.length || 0 }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
