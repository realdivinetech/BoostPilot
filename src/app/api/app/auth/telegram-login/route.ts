import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramLogin } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';
import { safeAccountUser } from '@/lib/auth/account';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/telegram-login
 * Body: the raw Telegram Login Widget payload (id, first_name,
 * last_name, username, photo_url, auth_date, hash). Verified with
 * the bot token, then a bp_session cookie is issued for the same
 * users row the mini app uses.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, string | undefined>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  }

  const tgUser = verifyTelegramLogin(body || {});
  if (!tgUser) {
    return NextResponse.json({ error: 'telegram_auth_failed' }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { getOrCreateUser } = await import('@/lib/supabase/user');
    const row = await getOrCreateUser(admin, tgUser);

    if (!row) {
      return NextResponse.json({ error: 'user_lookup_failed' }, { status: 500 });
    }
    if (row.is_blocked) {
      return NextResponse.json({ error: 'account_blocked' }, { status: 403 });
    }

    const res = NextResponse.json({ user: safeAccountUser(row) });
    res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, row.session_version ?? 1), sessionCookieOptions());
    return res;
  } catch (e) {
    console.error('Telegram login failed:', e);
    return NextResponse.json({ error: 'telegram_login_failed' }, { status: 500 });
  }
}
