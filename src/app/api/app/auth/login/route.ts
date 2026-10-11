import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateAccountEmail, resolveAccountRow, safeAccountUser } from '@/lib/auth/account';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/login { email, password }
 * Website email login -> bp_session cookie bound to the users row.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = validateAccountEmail(body.email);
    const password = String(body.password || '');
    if (!password) {
      return NextResponse.json({ error: 'Password required' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        return NextResponse.json({ error: 'email_not_verified' }, { status: 403 });
      }
      if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
        return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
      }
      if (msg.includes('rate limit') || msg.includes('too many')) {
        return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
      }
      // Transport/config failures must NOT read as "wrong password" -
      // that pushes users into pointless password resets during outages.
      console.error('Login auth error:', error.message);
      return NextResponse.json({ error: 'login_unavailable' }, { status: 503 });
    }

    const authUser = data.user;
    if (!authUser) {
      return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
    }

    const admin = createAdminClient();
    const row = await resolveAccountRow(admin, {
      authUserId: authUser.id,
      email: authUser.email || email,
      emailVerified: !!authUser.email_confirmed_at,
    });

    if (row.is_blocked) {
      return NextResponse.json({ error: 'account_blocked' }, { status: 403 });
    }

    const res = NextResponse.json({ user: safeAccountUser(row) });
    res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, row.session_version ?? 1), sessionCookieOptions());
    return res;
  } catch (e: any) {
    const message = e?.message || 'login_failed';
    if (message === 'account_conflict') {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message === 'lookup_failed' || message === 'create_failed' || message === 'update_failed') {
      console.error('Auth login account setup failed:', message);
      return NextResponse.json({ error: 'account_setup_failed' }, { status: 500 });
    }
    if (String(message).startsWith('Enter a valid') || message === 'Email too long') {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error('Auth login failed:', e);
    return NextResponse.json({ error: 'login_failed' }, { status: 500 });
  }
}
