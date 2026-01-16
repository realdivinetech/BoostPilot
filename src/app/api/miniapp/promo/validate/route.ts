import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { code } = body;

  if (!code) {
    return NextResponse.json({ error: 'Promo code is required' }, { status: 400 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const user = await getOrCreateUser(adminSupabase, telegramUser);

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Fetch promo using admin client (bypassing RLS)
  const { data: promo, error: promoError } = await adminSupabase
    .from('promos')
    .select('*')
    .eq('code', code.toUpperCase())
    .eq('is_active', true)
    .single();

  if (promoError || !promo) {
    return NextResponse.json({ error: 'Invalid or expired promo code' }, { status: 404 });
  }

  // Check dates
  const now = new Date();
  if (promo.expires_at && new Date(promo.expires_at) < now) {
    return NextResponse.json({ error: 'Promo code expired' }, { status: 400 });
  }

  // Check global limit using admin client
  if (promo.max_uses) {
    const [{ count: countUsages }, { count: countOrders }] = await Promise.all([
      adminSupabase.from('promo_usages').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code),
      adminSupabase.from('orders').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code)
    ]);

    const totalCount = (countUsages || 0) + (countOrders || 0);

    if (totalCount >= promo.max_uses) {
      return NextResponse.json({ error: 'Promo code usage limit reached' }, { status: 400 });
    }
  }

  // Check per user limit using admin client
  const [{ count: userCountUsages }, { count: userCountOrders }] = await Promise.all([
    adminSupabase.from('promo_usages').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code).eq('user_id', user.id),
    adminSupabase.from('orders').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code).eq('user_id', user.id)
  ]);

  const totalUserCount = (userCountUsages || 0) + (userCountOrders || 0);

  if (totalUserCount >= (promo.per_user_limit || 1)) {
    return NextResponse.json({ error: 'You have already used this promo code' }, { status: 400 });
  }

  return NextResponse.json({
    code: promo.code,
    type: promo.type,
    discount_value: promo.discount_value
  });
}
