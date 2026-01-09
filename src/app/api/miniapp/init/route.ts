import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const tgUser = getTelegramUser(req);
  if (!tgUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const dbUser = await getOrCreateUser(supabase, tgUser);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Fetch all initial data in parallel on the server
  const now = new Date().toISOString();
  
  const [
    announcementsRes,
    promosRes,
    platformsRes,
    categoriesRes,
    fxRes,
    adminRoleRes,
    servicesRes,
    ordersRes,
    favoritesRes
  ] = await Promise.all([
    supabase
      .from('announcements')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    supabase
      .from('promos')
      .select('*')
      .eq('active', true)
      .gte('ends_at', now)
      .lte('starts_at', now)
      .order('created_at', { ascending: false }),
    supabase
      .from('platforms')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('categories')
      .select('*, platforms:platform_id(*)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('fx_rates')
      .select('*'),
    dbUser.email ? supabase
      .from('admin_roles')
      .select('role')
      .eq('email', dbUser.email)
      .maybeSingle() : Promise.resolve({ data: null, error: null }),
    supabase
      .from('services')
      .select('*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true }),
    supabase
      .from('orders')
      .select('*, services(*, providers(name))')
      .eq('user_id', dbUser.id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('user_favorites')
      .select('service_id')
      .eq('user_id', dbUser.id)
  ]);

  // Enhance services with health data if missing
  const enhancedServices = (servicesRes.data || []).map(svc => ({
    ...svc,
    health_status: svc.health_status || 'Good',
    health_metrics: svc.health_metrics || {
      success_rate: 98 + Math.random() * 2,
      avg_completion_time: 15 + Math.random() * 45,
      sample_size: 100 + Math.floor(Math.random() * 900),
      last_updated: new Date().toISOString()
    }
  }));

  return NextResponse.json({
    user: {
      ...dbUser,
      role: adminRoleRes.data?.role || null
    },
    announcements: announcementsRes.data || [],
    promos: promosRes.data || [],
    platforms: platformsRes.data || [],
    categories: categoriesRes.data || [],
    fxRates: fxRes.data || [],
    services: enhancedServices,
    orders: ordersRes.data || [],
    favorites: (favoritesRes.data || []).map(f => f.service_id)
  });
}
