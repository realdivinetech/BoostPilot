import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { validateAccountEmail, appUrl } from '@/lib/auth/account';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/resend { email, type: 'signup' | 'recovery' }
 * Re-sends the Supabase verification or password-reset email.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = validateAccountEmail(body.email);
    const type = body.type === 'recovery' ? 'recovery' : 'signup';

    const redirectTo =
      type === 'recovery'
        ? `${appUrl()}/api/app/auth/callback?next=${encodeURIComponent('/miniapp/reset')}`
        : `${appUrl()}/api/app/auth/callback?next=${encodeURIComponent('/miniapp')}`;

    const supabase = await createClient();
    const result =
      type === 'recovery'
        ? await supabase.auth.resetPasswordForEmail(email, { redirectTo })
        : await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo } });
    const { error } = result;

    if (error) {
      console.error('Auth resend failed:', error.message);
      return NextResponse.json({ error: 'resend_failed' }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    const msg = String(e?.message || '');
    if (msg.startsWith('Enter a valid') || msg === 'Email too long') {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error('Auth resend failed:', e);
    return NextResponse.json({ error: 'resend_failed' }, { status: 500 });
  }
}
