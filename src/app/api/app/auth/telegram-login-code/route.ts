import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUser } from '@/lib/supabase/user';
import { safeAccountUser, sha256Hex } from '@/lib/auth/account';
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CODE_TTL_SECONDS = 600;
const NO_STORE = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * Telegram deep-link sign-in (works without the Login Widget):
 *  - POST                -> create a one-time code + t.me deep link
 *  - GET  ?code=...      -> poll; once the bot claimed the code the
 *                           session cookie is issued here.
 * The code proves control of the browser; the deep link proves control
 * of the Telegram account. Claim runs claim_login_challenge (RPC).
 */
export async function POST() {
  try {
    const botUsername = process.env.BOT_USERNAME || '';
    if (!botUsername) {
      return NextResponse.json({ error: 'telegram_unavailable' }, { status: 503 });
    }

    const code = randomBytes(9).toString('base64url');
    const admin = createAdminClient();
    const { error } = await admin.from('login_challenges').insert({
      code_hash: sha256Hex(code),
      expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
    });
    if (error) {
      console.error('Login code create failed:', error.message);
      return NextResponse.json({ error: 'code_create_failed' }, { status: 500 });
    }

    await admin
      .from('login_challenges')
      .delete()
      .lt('expires_at', new Date(Date.now() - 3600_000).toISOString());

    return NextResponse.json({
      code,
      url: `https://t.me/${botUsername}?start=login_${code}`,
      expiresInSeconds: CODE_TTL_SECONDS,
    }, { headers: NO_STORE });
  } catch (e) {
    console.error('Login code create failed:', e);
    return NextResponse.json({ error: 'code_create_failed' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('code') || '';
    if (!code || code.length > 64) {
      return NextResponse.json({ status: 'invalid' }, { headers: NO_STORE });
    }

    const admin = createAdminClient();
    const { data: ch, error } = await admin
      .from('login_challenges')
      .select('*')
      .eq('code_hash', sha256Hex(code))
      .maybeSingle();
    if (error) {
      console.error('Login code lookup failed:', error.message);
      return NextResponse.json({ status: 'error' }, { headers: NO_STORE });
    }
    if (!ch) return NextResponse.json({ status: 'invalid' }, { headers: NO_STORE });
    if (!ch.consumed_at) {
      if (new Date(ch.expires_at).getTime() < Date.now()) {
        return NextResponse.json({ status: 'expired' }, { headers: NO_STORE });
      }
      return NextResponse.json({ status: 'pending' }, { headers: NO_STORE });
    }

    // One-shot: only the poll that actually deletes the consumed row
    // may mint a session (a leaked code cannot be replayed).
    const { data: redeemed } = await admin
      .from('login_challenges')
      .delete()
      .eq('code_hash', sha256Hex(code))
      .select('code_hash');
    if (!redeemed || redeemed.length === 0) {
      return NextResponse.json({ status: 'invalid' }, { headers: NO_STORE });
    }

    const row = await getOrCreateUser(admin, {
      id: ch.telegram_id,
      username: ch.username,
      first_name: ch.first_name,
      last_name: ch.last_name,
      photo_url: ch.photo_url,
    });
    if (!row) {
      return NextResponse.json({ status: 'error' }, { headers: NO_STORE });
    }
    if (row.is_blocked) {
      return NextResponse.json({ status: 'blocked' }, { headers: NO_STORE });
    }

    const res = NextResponse.json({ status: 'ok', user: safeAccountUser(row) }, { headers: NO_STORE });
    res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, row.session_version ?? 1), sessionCookieOptions());
    return res;
  } catch (e) {
    console.error('Login code poll failed:', e);
    return NextResponse.json({ status: 'error' }, { headers: NO_STORE });
  }
}
