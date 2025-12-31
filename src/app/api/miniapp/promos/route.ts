import { createAdminClient } from '@/lib/supabase/admin';
import { validateTelegramInitData } from '@/lib/telegram';
import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData || !validateTelegramInitData(initData)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: promos, error } = await supabase
    .from('promos')
    .select('*')
    .eq('active', true)
    .gte('ends_at', new Date().toISOString())
    .lte('starts_at', new Date().toISOString())
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(promos);
}
