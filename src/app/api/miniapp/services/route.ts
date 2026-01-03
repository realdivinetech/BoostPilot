import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  if (!process.env.BOT_TOKEN) {
    console.error('MiniApp: BOT_TOKEN is missing in environment variables!');
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN);
  if (!user) {
    console.error('MiniApp: Unauthorized access attempt with initData:', initData.substring(0, 50) + '...');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  console.log('MiniApp: Authorized user:', user.username || user.id);

  const supabase = createAdminClient();
  const { data: services, error } = await supabase
    .from('services')
    .select('*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)')
    .eq('is_active', true)
    .order('id');

  if (error) {
    console.error('Database error fetching services:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Debug log to see what's being returned
  console.log(`MiniApp: Found ${services?.length || 0} active services`);

  return NextResponse.json(services);
}
