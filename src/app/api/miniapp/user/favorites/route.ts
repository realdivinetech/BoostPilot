import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) return NextResponse.json({ error: 'Missing initData' }, { status: 401 });

  const tgUser = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!tgUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const supabase = createAdminClient();
  
  // Get user's UUID from telegram_id
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', tgUser.id)
    .single();

  if (userError || !user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { data: favorites, error } = await supabase
    .from('favorites')
    .select('service_id')
    .eq('user_id', user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(favorites.map(f => f.service_id));
}

export async function POST(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) return NextResponse.json({ error: 'Missing initData' }, { status: 401 });

  const tgUser = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!tgUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { serviceId, action } = await req.json();
  if (!serviceId) return NextResponse.json({ error: 'Missing serviceId' }, { status: 400 });

  const supabase = createAdminClient();
  
  // Get user's UUID
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('telegram_id', tgUser.id)
    .single();

  if (userError || !user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  if (action === 'add') {
    const { error } = await supabase
      .from('favorites')
      .upsert({ user_id: user.id, service_id: serviceId }, { onConflict: 'user_id,service_id' });
    
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } else if (action === 'remove') {
    const { error } = await supabase
      .from('favorites')
      .delete()
      .eq('user_id', user.id)
      .eq('service_id', serviceId);
    
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
