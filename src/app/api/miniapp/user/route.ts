import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/utils/supabase/admin';

export async function GET(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!user) {
    return NextResponse.json({ error: 'Invalid initData' }, { status: 403 });
  }

  const supabase = createAdminClient();
  const { data: dbUser, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', user.id)
    .single();

  if (error || !dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  return NextResponse.json(dbUser);
}
