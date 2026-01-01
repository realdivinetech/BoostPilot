import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyTelegramInitData } from '@/lib/telegram';

export async function GET(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: platforms, error } = await supabase
    .from('platforms')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) {
    console.error('Database error fetching platforms:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(platforms);
}
