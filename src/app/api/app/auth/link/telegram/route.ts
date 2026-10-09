import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { requireAppAuth } from '@/lib/app-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { sha256Hex } from '@/lib/auth/account';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ACTIVE = 5;

/**
 * POST /api/app/auth/link/telegram
 * Website (or mini app) session -> one-time code the user redeems in
 * the bot via t.me/<bot>?start=link_<code>. The code is stored as a
 * SHA-256 hash, expires in 10 minutes, is single-use, and is capped
 * at 5 active codes per account.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAppAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  if (auth.user.telegram_id) {
    return NextResponse.json({ error: 'already_linked', telegram_id: auth.user.telegram_id }, { status: 409 });
  }

  const botUsername = process.env.BOT_USERNAME || '';
  if (!botUsername) {
    return NextResponse.json({ error: 'bot_not_configured' }, { status: 500 });
  }

  try {
    const admin = createAdminClient();
    const now = new Date().toISOString();

    // Prune expired codes, then rate-limit the remaining active ones.
    await admin
      .from('link_challenges')
      .delete()
      .eq('user_id', auth.user.id)
      .lt('expires_at', now);

    const { count } = await admin
      .from('link_challenges')
      .select('code_hash', { count: 'exact', head: true })
      .eq('user_id', auth.user.id)
      .gt('expires_at', now)
      .is('consumed_at', null);

    if ((count ?? 0) >= MAX_ACTIVE) {
      return NextResponse.json({ error: 'too_many_codes' }, { status: 429 });
    }

    const code = randomBytes(9).toString('base64url');
    const { error } = await admin.from('link_challenges').insert({
      code_hash: sha256Hex(code),
      user_id: auth.user.id,
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
    });
    if (error) throw error;

    return NextResponse.json({
      code,
      url: `https://t.me/${botUsername}?start=link_${code}`,
      expires_in: CODE_TTL_MS / 1000,
    });
  } catch (e) {
    console.error('Link code creation failed:', e);
    return NextResponse.json({ error: 'link_failed' }, { status: 500 });
  }
}
