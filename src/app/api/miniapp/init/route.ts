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
    adminRoleRes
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
      .maybeSingle() : Promise.resolve({ data: null })
  ]);

  console.log('API Init: Fetching platforms:', platformsRes.data?.map(p => ({ id: p.id, name: p.name, active: p.is_active })));

  return NextResponse.json({
    user: {
      ...dbUser,
      role: adminRoleRes.data?.role || null
    },
    announcements: announcementsRes.data || [],
    promos: promosRes.data || [],
    platforms: platformsRes.data || [],
    categories: categoriesRes.data || [],
    fxRates: fxRes.data || []
  });
}
