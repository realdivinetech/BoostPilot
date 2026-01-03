import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUser } from '@/lib/supabase/user';

export async function GET(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  console.log('MiniApp: Authorized user:', telegramUser.username || telegramUser.id);

  const supabase = createAdminClient();
  
  // Ensure user exists (for tracking/consistency)
  await getOrCreateUser(supabase, telegramUser);

  const { data: services, error } = await supabase
    .from('services')
    .select('*, categories:category_id(*), platforms:platform_id(*), providers:provider_id(*)')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });

  if (error) {
    console.error('Database error fetching services:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Debug log to see what's being returned
  console.log(`MiniApp: Found ${services?.length || 0} active services`);

  return NextResponse.json(services);
}
