import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient();
  
  // Ensure user exists (for tracking/consistency)
  // Note: We use the standard client here, but if the user doesn't exist, 
  // the insert might still fail if RLS for 'users' doesn't allow anon insert.
  // In that case, we should use adminSupabase for getOrCreateUser.
  await getOrCreateUser(supabase, telegramUser);

  const { data: platforms, error } = await supabase
    .from('platforms')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    console.error('Database error fetching platforms:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(platforms);
}
