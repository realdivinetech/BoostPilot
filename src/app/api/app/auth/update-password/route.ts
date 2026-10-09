import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateAccountPassword } from '@/lib/auth/account';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/update-password
 * Two paths:
 *  - { password } after following the reset link (Supabase recovery
 *    session in cookies)
 *  - { currentPassword, password } from a logged-in website session
 *    (verifies the current password before switching)
 */
export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }

  let newPassword: string;
  try {
    newPassword = validateAccountPassword(body.password);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session) {
      // Recovery-link path: the session proves mailbox ownership.
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('different from the old') || msg.includes('same as')) {
          return NextResponse.json({ error: 'same_password' }, { status: 400 });
        }
        if (
          msg.includes('refresh token') ||
          msg.includes('session not found') ||
          msg.includes('session_not_found') ||
          msg.includes('invalid jwt') ||
          msg.includes('user from session')
        ) {
          return NextResponse.json({ error: 'link_expired' }, { status: 401 });
        }
        console.error('Password update failed:', error.message);
        return NextResponse.json({ error: 'update_failed', detail: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    // Logged-in website session + current password proof.
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const parsed = token ? verifySessionToken(token) : null;
    if (!parsed) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: row } = await admin
      .from('users')
      .select('id, email, auth_user_id')
      .eq('id', parsed.userId)
      .maybeSingle();

    if (!row?.auth_user_id || !row.email || !body.currentPassword) {
      return NextResponse.json({ error: 'password_required' }, { status: 400 });
    }

    const anon = await createClient();
    const { error: verifyError } = await anon.auth.signInWithPassword({
      email: row.email,
      password: String(body.currentPassword),
    });
    if (verifyError) {
      return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
    }

    const { error: adminError } = await admin.auth.admin.updateUserById(row.auth_user_id, {
      password: newPassword,
    });
    if (adminError) {
      return NextResponse.json({ error: 'update_failed', detail: adminError.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('Update password failed:', e);
    return NextResponse.json({ error: 'update_failed' }, { status: 500 });
  }
}
