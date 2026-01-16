import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const tgUser = getTelegramUser(req);
  if (!tgUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const user = await getOrCreateUser(adminSupabase, tgUser);

  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { data: favorites, error } = await adminSupabase
    .from('favorites')
    .select('service_id')
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(favorites.map(f => f.service_id), {
    headers: {
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  });
}

export async function POST(req: NextRequest) {
  const tgUser = getTelegramUser(req);
  if (!tgUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { serviceId, action } = await req.json();
  if (!serviceId) return NextResponse.json({ error: 'Missing serviceId' }, { status: 400 });

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const user = await getOrCreateUser(adminSupabase, tgUser);

  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  // If no action provided, toggle
  if (!action) {
    const { data: existing } = await adminSupabase
      .from('favorites')
      .select('id')
      .eq('user_id', user.id)
      .eq('service_id', serviceId)
      .single();

    if (existing) {
      await adminSupabase.from('favorites').delete().eq('id', existing.id);
    } else {
      await adminSupabase.from('favorites').insert({ user_id: user.id, service_id: serviceId });
    }
  } else if (action === 'add') {
    await adminSupabase
      .from('favorites')
      .upsert({ user_id: user.id, service_id: serviceId }, { onConflict: 'user_id,service_id' });
  } else if (action === 'remove') {
    await adminSupabase
      .from('favorites')
      .delete()
      .eq('user_id', user.id)
      .eq('service_id', serviceId);
  }

  // Always return updated favorites list
  const { data: favorites } = await adminSupabase
    .from('favorites')
    .select('service_id')
    .eq('user_id', user.id);

  return NextResponse.json({ 
    success: true, 
    favorites: (favorites || []).map(f => f.service_id) 
  });
}
