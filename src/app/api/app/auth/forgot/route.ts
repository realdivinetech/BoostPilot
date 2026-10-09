import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { validateAccountEmail, appUrl } from '@/lib/auth/account';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/forgot { email }
 * Starts the Supabase password-reset email. Always answers OK so the
 * endpoint cannot be used to probe which addresses exist.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = validateAccountEmail(body.email);

    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl()}/api/app/auth/callback?next=${encodeURIComponent('/miniapp/reset')}`,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    if (String(e?.message || '').startsWith('Enter a valid')) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    console.error('Auth forgot-password failed:', e);
    // Same generic answer on failure - no user enumeration.
    return NextResponse.json({ ok: true });
  }
}
