import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendTelegramMessage } from '@/lib/telegram';
import { escapeLike } from '@/lib/auth/account';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Revokes every other bp_session; the caller reissues with the new version. */
async function bumpSessionVersion(admin: ReturnType<typeof createAdminClient>, userId: string, current: number): Promise<number> {
  const next = current + 1;
  const { data: updated, error } = await admin
    .from('users')
    .update({ session_version: next })
    .eq('id', userId)
    .eq('session_version', current)
    .select('id');
  if (error) {
    console.error('session_version bump failed:', error.message);
    return current;
  }
  if (updated && updated.length > 0) return next;
  // Concurrent bump - force increment anyway so other sessions still die.
  const { error: forceError } = await admin.from('users').update({ session_version: next }).eq('id', userId);
  if (forceError) {
    console.error('session_version bump failed:', forceError.message);
    return current;
  }
  return next;
}

/**
 * POST /api/app/auth/unlink { target: 'telegram' | 'email', password? }
 *
 * Hard rules (enforced here, not just in the UI):
 *  - an account always keeps at least one verified login method;
 *  - email removal requires the password confirmation;
 *  - mailboxes holding an admin role can never be removed.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAppAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const target = body.target;
  const admin = createAdminClient();
  const row = auth.user;

  if (target === 'telegram') {
    // Refuse when email login is not fully established yet.
    if (!row.auth_user_id || !row.email_verified) {
      return NextResponse.json({ error: 'link_email_first' }, { status: 400 });
    }
    if (!row.telegram_id) {
      return NextResponse.json({ error: 'not_linked' }, { status: 400 });
    }

    // Notify BEFORE the identity is removed.
    try {
      await sendTelegramMessage(
        row.telegram_id,
        'Your Telegram account was unlinked from BoostPilot. Balance, orders and email login stay untouched. Open the bot again anytime to start a fresh, separate account.'
      );
    } catch {
      // Best effort - the unlink proceeds either way.
    }

    const { error: updateError } = await admin
      .from('users')
      .update({ telegram_id: null, telegram_linked_at: null })
      .eq('id', row.id);
    if (updateError) {
      console.error('Unlink telegram failed:', updateError.message);
      return NextResponse.json({ error: 'unlink_failed' }, { status: 500 });
    }

    await admin
      .from('link_challenges')
      .delete()
      .eq('user_id', row.id);

    const { error: notifyError } = await admin.from('notifications').insert({
      user_id: row.id,
      type: 'account_unlinked',
      payload: { channel: 'telegram', detail: 'Telegram was unlinked from your account.' },
      status: 'sent',
    });
    if (notifyError) console.error('Unlink notification failed:', notifyError.message);

    const newVersion = await bumpSessionVersion(admin, row.id, row.session_version ?? 1);
    const res = NextResponse.json({ unlinked: true, target });
    res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, newVersion), sessionCookieOptions());
    return res;
  }

  if (target === 'email') {
    if (!row.telegram_id) {
      return NextResponse.json({ error: 'link_telegram_first' }, { status: 400 });
    }
    if (!row.auth_user_id || !row.email) {
      return NextResponse.json({ error: 'not_linked' }, { status: 400 });
    }

    const password = String(body.password || '');
    if (!password) {
      return NextResponse.json({ error: 'password_required' }, { status: 400 });
    }

    // Admin mailboxes keep their credential - the panel depends on it.
    const { data: adminRole } = await admin
      .from('admin_roles')
      .select('email')
      .ilike('email', escapeLike(row.email))
      .maybeSingle();
    if (adminRole) {
      return NextResponse.json({ error: 'admin_email' }, { status: 400 });
    }

    // Password proof before destroying the credential.
    try {
      const supabase = await createClient();
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: row.email,
        password,
      });
      if (verifyError) {
        return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
      }
      await supabase.auth.signOut().catch(() => undefined);
    } catch (e) {
      console.error('Unlink email verification failed:', e);
      return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
    }

    // Detach the row FIRST so a failed credential delete can never leave
    // users.auth_user_id pointing at a deleted auth user (which would make
    // email login fail forever). If the delete then fails, the credential
    // is simply orphaned - recoverable; the inverse is not.
    const { error: updateError } = await admin
      .from('users')
      .update({ email: null, email_verified: false, auth_user_id: null, email_linked_at: null })
      .eq('id', row.id);
    if (updateError) {
      console.error('Unlink email row update failed:', updateError.message);
      return NextResponse.json({ error: 'unlink_failed' }, { status: 500 });
    }

    try {
      const { error: deleteError } = await admin.auth.admin.deleteUser(row.auth_user_id);
      if (deleteError) {
        // Row already detached; log but don't fail the request.
        console.error('Unlink email credential delete failed:', deleteError.message);
      }
    } catch (e) {
      console.error('Unlink email credential delete threw:', e);
    }

    const { error: notifyError } = await admin.from('notifications').insert({
      user_id: row.id,
      type: 'account_unlinked',
      payload: { channel: 'email', detail: 'Email sign-in was removed from your account.' },
      status: 'sent',
    });
    if (notifyError) console.error('Unlink notification failed:', notifyError.message);

    const newVersion = await bumpSessionVersion(admin, row.id, row.session_version ?? 1);
    const res = NextResponse.json({ unlinked: true, target });
    res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, newVersion), sessionCookieOptions());
    return res;
  }

  return NextResponse.json({ error: 'invalid_target' }, { status: 400 });
}
