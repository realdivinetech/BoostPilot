import { NextRequest } from 'next/server';
import { getTelegramUser } from './telegram';
import { SESSION_COOKIE, verifySessionToken } from './session';

/**
 * Unified app authentication for end users.
 *
 * 1. Telegram mini app  -> per-request initData header (existing flow)
 * 2. Website            -> bp_session cookie
 *
 * Both resolve to a single public.users row. Returns null when the
 * request carries no valid identity.
 */
export type AppAuth = {
  user: any;
  tgUser: any | null;
  kind: 'telegram' | 'session';
};

export async function requireAppAuth(req: NextRequest): Promise<AppAuth | null> {
  const tgUser = getTelegramUser(req);
  const { createAdminClient } = await import('@/lib/supabase/admin');
  const admin = createAdminClient();

  if (tgUser) {
    const { getOrCreateUser } = await import('@/lib/supabase/user');
    const user = await getOrCreateUser(admin, tgUser);
    if (!user) return null;
    if (user.is_blocked) return null;
    return { user, tgUser, kind: 'telegram' };
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const parsed = verifySessionToken(token);
  if (!parsed) return null;

  const { data: user } = await admin
    .from('users')
    .select('*')
    .eq('id', parsed.userId)
    .maybeSingle();

  if (!user) return null;
  // Revoked: cookie minted before the last session_version bump.
  if ((user.session_version ?? 1) !== parsed.version) return null;
  if (user.is_blocked) return null;

  return { user, tgUser: null, kind: 'session' };
}
