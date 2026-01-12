import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createClient } from '@/lib/supabase/server';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createClient();
  const dbUser = await getOrCreateUser(supabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found and could not be created' }, { status: 404 });
  }

  // Check if user has an admin role
  let role = null;
  if (dbUser.email) {
    const { data: adminData } = await supabase
      .from('admin_roles')
      .select('role')
      .eq('email', dbUser.email)
      .maybeSingle();
    
    if (adminData) {
      role = adminData.role;
    }
  }

  return NextResponse.json({
    ...dbUser,
    role
  });
}
