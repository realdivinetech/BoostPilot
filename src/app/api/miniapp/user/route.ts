import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUser } from '@/lib/supabase/user';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const dbUser = await getOrCreateUser(supabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found and could not be created' }, { status: 404 });
  }

  return NextResponse.json(dbUser);
}
