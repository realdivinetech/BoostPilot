import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { safeAccountUser } from '@/lib/auth/account';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * GET /api/app/auth/session
 * Website gate: reports whether a valid bp_session cookie exists.
 * Also hands the client the bot username (needed for the Telegram
 * login widget and account-link deep links).
 */
export async function GET(req: NextRequest) {
  const botUsername = process.env.BOT_USERNAME || '';
  const token = req.cookies.get(SESSION_COOKIE)?.value;

  if (!token) {
    return NextResponse.json({ authenticated: false, botUsername }, { headers: NO_STORE });
  }

  const parsed = verifySessionToken(token);
  if (!parsed) {
    return NextResponse.json({ authenticated: false, botUsername }, { headers: NO_STORE });
  }

  try {
    const admin = createAdminClient();
    const { data: user } = await admin
      .from('users')
      .select('*')
      .eq('id', parsed.userId)
      .maybeSingle();

    if (!user || (user.session_version ?? 1) !== parsed.version || user.is_blocked) {
      return NextResponse.json({ authenticated: false, botUsername }, { headers: NO_STORE });
    }

    return NextResponse.json(
      { authenticated: true, user: safeAccountUser(user), botUsername },
      { headers: NO_STORE }
    );
  } catch (e) {
    console.error('Auth session check failed:', e);
    return NextResponse.json({ authenticated: false, botUsername }, { headers: NO_STORE });
  }
}
