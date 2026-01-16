import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { getOrCreateUser } from '@/lib/supabase/user';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  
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
  }, {
    headers: {
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  });
}

export async function POST(req: NextRequest) {
  const user = getTelegramUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { terms_accepted, ndpr_consent } = body;

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    const dbUser = await getOrCreateUser(adminSupabase, user);

    if (!dbUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const updates: any = {};
    if (terms_accepted !== undefined) {
      updates.terms_accepted = terms_accepted;
      if (terms_accepted) {
        updates.consent_date = new Date().toISOString();
      }
    }
    if (ndpr_consent !== undefined) {
      updates.ndpr_consent = ndpr_consent;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No updates provided' }, { status: 400 });
    }

    const { data: updatedUser, error } = await adminSupabase
      .from('users')
      .update(updates)
      .eq('id', dbUser.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
