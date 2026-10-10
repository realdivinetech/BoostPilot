import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  validateAccountEmail,
  validateAccountPassword,
  appUrl,
  resolveAccountRow,
  safeAccountUser,
} from '@/lib/auth/account';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/signup { email, password }
 * Website self-registration. Supabase Auth holds the credential; the
 * public.users row is created/linked when the mailbox is verified
 * (or immediately when the project auto-confirms).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = validateAccountEmail(body.email);
    const password = validateAccountPassword(body.password);

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${appUrl()}/api/app/auth/callback?next=${encodeURIComponent('/miniapp')}`,
      },
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('already registered') || msg.includes('already been registered')) {
        return NextResponse.json({ error: 'account_exists' }, { status: 409 });
      }
      console.error('Auth signup error:', error.message);
      return NextResponse.json({ error: 'signup_failed' }, { status: 400 });
    }

    const authUser = data.user;
    if (!authUser) {
      return NextResponse.json({ error: 'signup_failed' }, { status: 400 });
    }

    const verified = !!authUser.email_confirmed_at;
    if (verified) {
      const admin = createAdminClient();
      const row = await resolveAccountRow(admin, {
        authUserId: authUser.id,
        email,
        emailVerified: true,
        firstName: body.first_name,
        lastName: body.last_name,
      });
      const res = NextResponse.json({ verified: true, user: safeAccountUser(row) });
      res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, row.session_version ?? 1), sessionCookieOptions());
      return res;
    }

    // Supabase silently swallows signups for existing unconfirmed users
    // (identities empty, no email sent). Resend the verification so the
    // mailbox always receives a usable link on repeat signups.
    if (Array.isArray(authUser.identities) && authUser.identities.length === 0) {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: `${appUrl()}/api/app/auth/callback?next=${encodeURIComponent('/miniapp')}`,
        },
      });
      if (resendError) {
        console.error('Auth signup resend failed:', resendError.message);
        return NextResponse.json({ error: 'resend_failed' }, { status: 429 });
      }
    }

    return NextResponse.json({ verified: false, email });
  } catch (e: any) {
    const message = e?.message || 'signup_failed';
    if (message === 'account_conflict') {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message === 'lookup_failed' || message === 'create_failed' || message === 'update_failed') {
      console.error('Auth signup account setup failed:', message);
      return NextResponse.json({ error: 'account_setup_failed' }, { status: 500 });
    }
    if (['Enter a valid email address', 'Email too long'].includes(message) ||
        String(message).startsWith('Password')) {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error('Auth signup failed:', e);
    return NextResponse.json({ error: 'signup_failed' }, { status: 500 });
  }
}
