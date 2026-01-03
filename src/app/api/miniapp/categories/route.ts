import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getTelegramUser } from '@/lib/telegram';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: categories, error } = await supabase
    .from('categories')
    .select('*, platforms:platform_id(*)')
    .eq('is_active', true)
    .order('name');

  if (error) {
    console.error('Database error fetching categories:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(categories);
}
