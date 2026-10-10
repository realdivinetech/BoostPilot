import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { validateAccountEmail, validateAccountPassword, escapeLike } from '@/lib/auth/account';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/link/email/merge { email, password }
 * The mailbox already belongs to a different BoostPilot account.
 * Supplying that account's password proves ownership of BOTH sides,
 * so the other account is absorbed into the current one via the
 * transactional merge_users RPC (current account survives).
 */
export async function POST(req: NextRequest) {
  const auth = await requireAppAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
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
    // Proof: log in as the "other" account with its own password.
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      const msg = (error?.message || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        return NextResponse.json({ error: 'email_not_verified' }, { status: 403 });
      }
      return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
    }

    const admin = createAdminClient();

    const byAuth = await admin
      .from('users')
      .select('*')
      .eq('auth_user_id', data.user.id)
      .maybeSingle();
    let other = byAuth.data;
    if (!other) {
      const byEmail = await admin
        .from('users')
        .select('*')
        .ilike('email', escapeLike(email))
        .maybeSingle();
      other = byEmail.data;
    }

    if (!other) {
      return NextResponse.json({ error: 'account_not_found' }, { status: 404 });
    }

    if (other.id === auth.user.id) {
      await supabase.auth.signOut().catch(() => undefined);
      return NextResponse.json({ merged: true, noop: true });
    }

    const { data: merged, error: mergeError } = await admin.rpc('merge_users', {
      p_from: other.id,
      p_to: auth.user.id,
      p_reason: 'link_email_merge',
    });

    // Drop the proof session - the browser keeps bp_session only.
    await supabase.auth.signOut().catch(() => undefined);

    if (mergeError) {
      console.error('Merge RPC failed:', mergeError.message);
      if (mergeError.message.includes('merge_both_have_email')) {
        return NextResponse.json({ error: 'both_have_email' }, { status: 409 });
      }
      return NextResponse.json({ error: 'merge_failed' }, { status: 500 });
    }

    const { error: notifyError } = await admin.from('notifications').insert({
      user_id: auth.user.id,
      type: 'account_linked',
      payload: { channel: 'email', detail: `Accounts merged - ${email} sign-in connected.` },
      status: 'sent',
    });
    if (notifyError) console.error('Merge notification failed:', notifyError.message);

    return NextResponse.json({ merged: true, summary: merged });
  } catch (e) {
    console.error('Link email merge failed:', e);
    return NextResponse.json({ error: 'merge_failed' }, { status: 500 });
  }
}
