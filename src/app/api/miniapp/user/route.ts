import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  const supabase = createClient();
  
  // Always use admin client for user lookup/creation
  const dbUser = await getOrCreateUser(adminSupabase, user);

  if (!dbUser) {
    return NextResponse.json({ error: 'User not found and could not be created' }, { status: 404 });
  }

  // Check if user has an admin role - using admin client for sensitive role check
  let role = null;
  if (dbUser.email) {
    const { data: adminData } = await adminSupabase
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
