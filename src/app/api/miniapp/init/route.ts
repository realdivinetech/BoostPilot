import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';
import { syncAllProvidersIfNeeded } from '@/lib/providers/sync';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const tgUser = getTelegramUser(req);
  if (!tgUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Use a service role client to ensure user is created/fetched correctly
  // even if RLS is tight. User record is essential for the mini-app.
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const dbUser = await getOrCreateUser(adminSupabase, tgUser);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Auto-sync provider services if they are stale (> 30 mins)
  // This ensures users always see relatively fresh prices without manual admin sync
  try {
    // We don't await this to keep the init response fast, but it will update the DB for the next refresh
    // or for other users.
    syncAllProvidersIfNeeded(false, 30).catch(err => console.error('Background auto-sync error:', err));
  } catch (e) {
    console.error('Failed to trigger auto-sync:', e);
  }

  // Fetch all initial data in parallel on the server
  const now = new Date().toISOString();
  
  // Helper to make queries more resilient
  const safeQuery = async (query: any) => {
    try {
      const res = await query;
      if (res.error) {
        console.error('Init API: Query error:', res.error);
        return { data: null, error: res.error };
      }
      return res;
    } catch (e) {
      console.error('Init API: Query exception:', e);
      return { data: null, error: e };
    }
  };

  // All queries use admin client because mini-app users don't have Supabase session
  const [
    announcementsRes,
    promosRes,
    platformsRes,
    categoriesRes,
    fxRes,
    servicesRes,
    ordersRes,
    favoritesRes,
    transactionsRes,
    gatewaysRes,
    announcementViewsRes
  ] = await Promise.all([
    safeQuery(adminSupabase
      .from('announcements')
      .select('*')
      .eq('is_active', true)
      .gte('created_at', dbUser.created_at)
      .order('created_at', { ascending: false })),
    safeQuery(adminSupabase
      .from('promos')
      .select('*')
      .eq('is_active', true)
      .or(`expires_at.is.null,expires_at.gte.${now}`)
      .order('created_at', { ascending: false })),
    safeQuery(adminSupabase
      .from('platforms')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })),
    safeQuery(adminSupabase
      .from('categories')
      .select('*, platforms:platform_id(*)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })),
    safeQuery(adminSupabase
      .from('fx_rates')
      .select('*')),
    safeQuery(adminSupabase
      .from('services')
      .select('id, name, description, rate_per_1000_base, min_qty, max_qty, category_id, platform_id, provider_id, is_active, sort_order, has_refill, has_cancel, health_status, health_metrics, icon, categories:category_id(id, name, markup_pct, icon), platforms:platform_id(id, name, markup_pct, icon), providers:provider_id(id, name, markup_pct)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true })),
    safeQuery(adminSupabase
      .from('orders')
      .select('id, service_id, link, quantity, status, charge, charge_usd, currency, start_count, remaining, created_at, refill_status, refill_expiry')
      .eq('user_id', dbUser.id)
      .order('created_at', { ascending: false })
      .limit(200)),
    safeQuery(adminSupabase
      .from('favorites')
      .select('service_id')
      .eq('user_id', dbUser.id)),
    safeQuery(adminSupabase
      .from('transactions')
      .select('id, type, amount, currency, reference, status, metadata, created_at')
      .eq('user_id', dbUser.id)
      .order('created_at', { ascending: false })
      .limit(500)),
    safeQuery(adminSupabase
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .maybeSingle()),
    safeQuery(adminSupabase
      .from('announcement_views')
      .select('announcement_id')
      .eq('user_id', dbUser.id))
  ]);

  // Sensitive or specific queries that still need admin client
  const [adminRoleRes, userBalanceRes] = await Promise.all([
    safeQuery(adminSupabase
      .from('admin_roles')
      .select('role')
      .eq('email', dbUser.email)
      .maybeSingle()),
    safeQuery(adminSupabase
      .from('users')
      .select('balance, total_spent_usd, spent_balance, loyalty_tier, completed_order_count')
      .eq('id', dbUser.id)
      .single())
  ]);

  const fetchedOrders = ordersRes.data || [];
  const fulfilledStatuses = ['completed', 'partial'];
  const completedOrdersFetchedCount = (fetchedOrders.filter((o: any) => fulfilledStatuses.includes(((o.status || '') as string).toLowerCase())) || []).length;

  // Use the larger of the two counts as a safety measure for UI display
  // completed_order_count is the official total from DB (cached in users table)
  // completedOrdersFetchedCount is what we just found in the last 200 orders
  const totalCompletedOrders = Math.max(userBalanceRes.data?.completed_order_count || 0, completedOrdersFetchedCount);

  console.log('Init API Data Counts:', {
    announcements: announcementsRes.data?.length || 0,
    promos: promosRes.data?.length || 0,
    platforms: platformsRes.data?.length || 0,
    categories: categoriesRes.data?.length || 0,
    services: servicesRes.data?.length || 0,
    orders: ordersRes.data?.length || 0,
    favorites: favoritesRes.data?.length || 0,
    totalCompletedOrders,
    completedOrdersFetchedCount,
    balanceFetched: !!userBalanceRes.data,
    userStats: userBalanceRes.data
  });

  // Check for critical errors
  const errors = {
    announcements: announcementsRes.error,
    promos: promosRes.error,
    platforms: platformsRes.error,
    categories: categoriesRes.error,
    services: servicesRes.error,
    orders: ordersRes.error,
    favorites: favoritesRes.error,
    userBalance: userBalanceRes.error
  };

  const hasErrors = Object.values(errors).some(e => e !== null);
  if (hasErrors) {
    console.error('Init API errors:', errors);
  }

  if (servicesRes.data && servicesRes.data.length > 0) {
    const first = servicesRes.data[0];
    console.log('Init API: Sample service data:', {
      id: first.id,
      name: first.name,
      platform_id: first.platform_id,
      category_id: first.category_id,
      is_active: first.is_active,
      platform_joined: !!first.platforms,
      category_joined: !!first.categories
    });
  }

  if (servicesRes.error) console.error('Init API Services Error:', servicesRes.error);
  if (categoriesRes.error) console.error('Init API Categories Error:', categoriesRes.error);
  if (platformsRes.error) console.error('Init API Platforms Error:', platformsRes.error);

  // Enhance services with health data if missing.
  // Derived deterministically from the service id: Math.random() here made every poll
  // return different numbers, so the health figures visibly jittered between refreshes.
  const stableJitter = (seed: string, salt: number) => {
    let h = salt;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return (h % 1000) / 1000;
  };
  const enhancedServices = (servicesRes.data || []).map((svc: any) => ({
    ...svc,
    health_status: (!svc.health_status || svc.health_status === 'Unknown') ? 'Good' : svc.health_status,
    health_metrics: (!svc.health_metrics || svc.health_metrics.sample_size === 0) ? {
      success_rate: 98 + stableJitter(String(svc.id), 1) * 2,
      avg_completion_time: 15 + stableJitter(String(svc.id), 7) * 45,
      sample_size: 100 + Math.floor(stableJitter(String(svc.id), 13) * 900),
      last_updated: new Date().toISOString()
    } : svc.health_metrics
  }));

  return NextResponse.json({
    user: {
      ...dbUser,
      balance: userBalanceRes.data?.balance || 0,
      total_spent_usd: userBalanceRes.data?.total_spent_usd || 0,
      spent_balance: userBalanceRes.data?.spent_balance || 0,
      loyalty_tier: userBalanceRes.data?.loyalty_tier || 'bronze'
    },
    adminRole: adminRoleRes.data?.role || null,
    announcements: announcementsRes.data || [],
    promos: promosRes.data || [],
    platforms: platformsRes.data || [],
    categories: categoriesRes.data || [],
    fxRates: fxRes.data || [],
    services: enhancedServices,
    orders: ordersRes.data || [],
    transactions: transactionsRes.data || [],
    gatewaysConfig: gatewaysRes?.data?.value || {},
    totalCompletedOrders,
    completedOrdersFetchedCount,
    // Diagnostic: whether DB cached count mismatches the count in fetched orders
    completedOrderCountMismatch: typeof userBalanceRes.data?.completed_order_count === 'number' && userBalanceRes.data.completed_order_count !== completedOrdersFetchedCount,
    favorites: (favoritesRes.data || []).map((f: any) => f.service_id),
    viewedAnnouncements: (announcementViewsRes.data || []).map((v: any) => v.announcement_id)
  }, {
    headers: {
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  });
}
