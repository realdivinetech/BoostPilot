import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateAccountEmail, validateAccountPassword, appUrl } from '@/lib/auth/account';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/link/email { email, password }
 * From the mini app (Telegram session) or website: attach an email
 * login to the current account.
 *
 *  - unverified mailbox -> target row id stored in the auth user's
 *    metadata (pending_link_user_id); the verification callback does
 *    the actual attach. users.email is never written before verify,
 *    so nobody can claim an address they don't control.
 *  - verified mailbox   -> attached immediately.
 *  - existing account   -> 409 account_exists; the client then offers
 *    the merge flow (/link/email/merge), which requires that account's
 *    password as proof.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAppAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  if (auth.user.auth_user_id) {
    return NextResponse.json({ error: 'already_linked', email: auth.user.email }, { status: 409 });
  }

  const body = await req.json().catch(() => ({}));

  let email: string;
  let password: string;
  try {
    email = validateAccountEmail(body.email);
    password = validateAccountPassword(body.password);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }

  try {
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
        // The mailbox already owns (or claimed) an account elsewhere.
        return NextResponse.json({ error: 'account_exists' }, { status: 409 });
      }
      console.error('Link email signUp error:', error.message);
      return NextResponse.json({ error: 'link_failed' }, { status: 400 });
    }

    const authUser = data.user;
    if (!authUser) {
      return NextResponse.json({ error: 'link_failed' }, { status: 400 });
    }

    const verified = !!authUser.email_confirmed_at;
    const admin = createAdminClient();
    const callbackUrl = `${appUrl()}/api/app/auth/callback?next=${encodeURIComponent('/miniapp')}`;

    // Unverified mailboxes must NOT be written to users.email: a signed-in
    // attacker could otherwise claim victim@x.com and lock the true owner
    // out forever (account_conflict). Instead the target row id rides in
    // the auth user's metadata and the callback attaches it on verify.
    if (!verified) {
      // Supabase silently swallows signups for existing unconfirmed users
      // (identities empty, no email sent) - always resend so the mailbox
      // receives a usable link, and make sure the pending metadata is set.
      const existingMeta = (authUser.user_metadata as any) || {};
      try {
        await admin.auth.admin.updateUserById(authUser.id, {
          user_metadata: { ...existingMeta, pending_link_user_id: auth.user.id },
        });
      } catch (e) {
        console.error('Link email metadata set failed:', e);
        return NextResponse.json({ error: 'link_failed' }, { status: 500 });
      }

      if (Array.isArray(authUser.identities) && authUser.identities.length === 0) {
        const { error: resendError } = await supabase.auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: callbackUrl },
        });
        if (resendError) {
          console.error('Link email resend failed:', resendError.message);
          return NextResponse.json({ error: 'resend_failed' }, { status: 429 });
        }
      }

      return NextResponse.json({ needsVerification: true, email });
    }

    // Verified at signUp time (auto-confirm project): attach immediately.
    const { data: updated, error: updateError } = await admin
      .from('users')
      .update({
        email,
        auth_user_id: authUser.id,
        email_verified: true,
        email_linked_at: new Date().toISOString(),
      })
      .eq('id', auth.user.id)
      .is('auth_user_id', null)
      .select()
      .single();

    if (updateError || !updated) {
      // Unique-email race or the account changed underneath us.
      console.error('Link email attach failed:', updateError?.message);
      return NextResponse.json({ error: 'account_exists' }, { status: 409 });
    }

    const { error: notifyError } = await admin.from('notifications').insert({
      user_id: updated.id,
      type: 'account_linked',
      payload: { channel: 'email', detail: 'Email login linked to your account.' },
      status: 'sent',
    });
    if (notifyError) console.error('Link notification failed:', notifyError.message);

    return NextResponse.json({ needsVerification: false, email });
  } catch (e) {
    console.error('Link email failed:', e);
    return NextResponse.json({ error: 'link_failed' }, { status: 500 });
  }
}
