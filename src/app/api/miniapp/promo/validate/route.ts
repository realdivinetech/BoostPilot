import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateTelegramInitData, parseTelegramInitData } from '@/lib/telegram/auth';

export async function POST(req: Request) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData || !validateTelegramInitData(initData)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const telegramUser = parseTelegramInitData(initData);
  const telegramId = telegramUser?.id;

  if (!telegramId) {
    return NextResponse.json({ error: 'Invalid telegram data' }, { status: 400 });
  }

  const body = await req.json();
  const { code } = body;

  if (!code) {
    return NextResponse.json({ error: 'Promo code is required' }, { status: 400 });
  }

  const supabase = createAdminClient();
  
  // Get user
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', telegramId)
    .single();

  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  // Fetch promo
  const { data: promo, error: promoError } = await supabase
    .from('promos')
    .select('*')
    .eq('code', code.toUpperCase())
    .eq('active', true)
    .single();

  if (promoError || !promo) {
    return NextResponse.json({ error: 'Invalid or expired promo code' }, { status: 404 });
  }

  // Check dates
  const now = new Date();
  if (promo.starts_at && new Date(promo.starts_at) > now) {
    return NextResponse.json({ error: 'Promo code not yet active' }, { status: 400 });
  }
  if (promo.ends_at && new Date(promo.ends_at) < now) {
    return NextResponse.json({ error: 'Promo code expired' }, { status: 400 });
  }

  // Check global limit
  if (promo.max_uses) {
    const [{ count: countUsages }, { count: countOrders }] = await Promise.all([
      supabase.from('promo_usages').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code)
    ]);

    const totalCount = (countUsages || 0) + (countOrders || 0);

    if (totalCount >= promo.max_uses) {
      return NextResponse.json({ error: 'Promo code usage limit reached' }, { status: 400 });
    }
  }

  // Check per user limit
  const [{ count: userCountUsages }, { count: userCountOrders }] = await Promise.all([
    supabase.from('promo_usages').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code).eq('user_id', user.id),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('promo_code', promo.code).eq('user_id', user.id)
  ]);

  const totalUserCount = (userCountUsages || 0) + (userCountOrders || 0);

  if (totalUserCount >= (promo.per_user_limit || 1)) {
    return NextResponse.json({ error: 'You have already used this promo code' }, { status: 400 });
  }

  return NextResponse.json({
    code: promo.code,
    discount_type: promo.discount_type,
    value: promo.value
  });
}
