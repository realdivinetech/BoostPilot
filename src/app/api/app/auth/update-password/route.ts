import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateAccountPassword } from '@/lib/auth/account';
import {
  createSessionToken,
  RECOVERY_MARKER_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyRecoveryMarker,
  verifySessionToken,
} from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/update-password
 * Two paths:
 *  - { password, nonce? } right after following a recovery link (the callback
 *    set the short-lived bp_recovery marker; an old login session
 *    alone is NOT enough)
 *  - { currentPassword, password } from a logged-in website session
 *    (verifies the current password before switching)
 * Both paths bump session_version (revoking every other bp_session)
 * and issue a fresh cookie for this browser.
 *
 * Leaked-password protection (HIBP):
 *  - A breached password is refused by GoTrue; surfaced here as weak_password.
 *  - When password updates require reauthentication and the session is stale,
 *    GoTrue asks for a one-time nonce. We email it via auth.reauthenticate()
 *    and ask the client to send it back (reauth_required / reauth_invalid).
 *  - { resendNonce: true } re-sends that code.
 */

type AuthFailure =
  | 'same_password'
  | 'weak_password'
  | 'reauth_needed'
  | 'reauth_invalid'
  | 'link_expired'
  | 'update_failed';

function classifyAuthFailure(error: { code?: string; message?: string } | null | undefined): AuthFailure {
  const code = (error?.code || '').toLowerCase();
  const msg = (error?.message || '').toLowerCase();
  if (code === 'reauthentication_needed' || msg.includes('reauthentication')) return 'reauth_needed';
  if (code === 'reauthentication_not_valid' || msg.includes('nonce has expired') || msg.includes('nonce is invalid')) {
    return 'reauth_invalid';
  }
  if (code === 'weak_password' || msg.includes('breach') || msg.includes('pwned') || msg.includes('hibp')) {
    return 'weak_password';
  }
  if (code === 'same_password' || msg.includes('different from the old') || msg.includes('same as')) {
    return 'same_password';
  }
  if (
    msg.includes('refresh token') ||
    msg.includes('session not found') ||
    msg.includes('session_not_found') ||
    msg.includes('invalid jwt') ||
    msg.includes('user from session')
  ) {
    return 'link_expired';
  }
  return 'update_failed';
}

function issueSession(res: NextResponse, userId: string, newVersion: number) {
  res.cookies.set(SESSION_COOKIE, createSessionToken(userId, newVersion), sessionCookieOptions());
}

/** Conditional bump with retry so concurrent bumps can't drop revocations. */
async function bumpSessionVersion(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
): Promise<number | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { data: row } = await admin
        .from('users')
        .select('id, session_version')
        .eq('id', userId)
        .maybeSingle();
      if (!row) return null;
      const current = row.session_version ?? 1;
      const next = current + 1;
      let query = admin
        .from('users')
        .update({ session_version: next })
        .eq('id', row.id);
      query = row.session_version == null ? query.is('session_version', null) : query.eq('session_version', current);
      const { data: updated, error } = await query.select('id');
      if (error) {
        console.error('session_version bump failed:', error.message);
        continue;
      }
      if (updated && updated.length > 0) return next;
      // Lost a race with a concurrent bump - retry with the fresh value.
    } catch (e) {
      console.error('session_version bump failed:', e);
    }
  }
  return null;
}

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

    // Recovery-link path: only a browser that just landed here via the
    // email link (signed bp_recovery marker set by the callback) may
    // change the password without the current one. An old login session
    // alone is NOT enough.
    const recoveryMarker =
      !!session && verifyRecoveryMarker(req.cookies.get(RECOVERY_MARKER_COOKIE)?.value, session.user.id);

    if (body.resendNonce === true) {
      if (!session || !recoveryMarker) {
        return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
      }
      const { error: reauthError } = await supabase.auth.reauthenticate();
      if (reauthError) {
        console.error('Reauthentication email failed:', reauthError.message);
        return NextResponse.json({ error: 'update_failed' }, { status: 500 });
      }
      return NextResponse.json({ ok: true, reauth: true });
    }

    if (session && recoveryMarker) {
      const nonce = typeof body.nonce === 'string' ? body.nonce.trim() : '';
      const { error } = await supabase.auth.updateUser(
        nonce ? { password: newPassword, nonce } : { password: newPassword },
      );
      if (error) {
        const failure = classifyAuthFailure(error);
        if (failure === 'reauth_needed') {
          const { error: reauthError } = await supabase.auth.reauthenticate();
          if (reauthError) {
            console.error('Reauthentication email failed:', reauthError.message);
            return NextResponse.json({ error: 'update_failed' }, { status: 500 });
          }
          return NextResponse.json({ error: 'reauth_required' }, { status: 400 });
        }
        if (failure === 'reauth_invalid') {
          return NextResponse.json({ error: 'reauth_invalid' }, { status: 400 });
        }
        if (failure === 'weak_password') {
          return NextResponse.json({ error: 'weak_password' }, { status: 400 });
        }
        if (failure === 'same_password') {
          return NextResponse.json({ error: 'same_password' }, { status: 400 });
        }
        if (failure === 'link_expired') {
          return NextResponse.json({ error: 'link_expired' }, { status: 401 });
        }
        console.error('Password update failed:', error.message);
        return NextResponse.json({ error: 'update_failed' }, { status: 400 });
      }

      const admin = createAdminClient();
      let accountRow: { id: string } | null = null;
      try {
        const { data } = await admin
          .from('users')
          .select('id, session_version')
          .eq('auth_user_id', session.user.id)
          .maybeSingle();
        accountRow = data;
      } catch (e) {
        console.error('Account row lookup failed after password reset:', e);
      }
      const newVersion = accountRow
        ? await bumpSessionVersion(admin, accountRow.id)
        : null;
      // Fail closed: if the bump didn't advance, other sessions stay
      // alive - refuse to mint a fresh one and surface the failure.
      if (accountRow && !newVersion) {
        return NextResponse.json({ error: 'update_failed' }, { status: 500 });
      }
      const res = NextResponse.json({ ok: true });
      if (accountRow && newVersion) issueSession(res, accountRow.id, newVersion);
      res.cookies.set(RECOVERY_MARKER_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
      return res;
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
      const msg = (verifyError.message || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        return NextResponse.json({ error: 'email_not_verified' }, { status: 403 });
      }
      return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
    }

    const { error: adminError } = await admin.auth.admin.updateUserById(row.auth_user_id, {
      password: newPassword,
    });
    if (adminError) {
      const failure = classifyAuthFailure(adminError);
      if (failure === 'weak_password') {
        return NextResponse.json({ error: 'weak_password' }, { status: 400 });
      }
      if (failure === 'same_password') {
        return NextResponse.json({ error: 'same_password' }, { status: 400 });
      }
      console.error('Password update failed:', adminError.message);
      return NextResponse.json({ error: 'update_failed' }, { status: 400 });
    }

    const newVersion = await bumpSessionVersion(admin, row.id);
    if (!newVersion) {
      return NextResponse.json({ error: 'update_failed' }, { status: 500 });
    }
    const res = NextResponse.json({ ok: true });
    issueSession(res, row.id, newVersion);
    return res;
  } catch (e) {
    console.error('Update password failed:', e);
    return NextResponse.json({ error: 'update_failed' }, { status: 500 });
  }
}
