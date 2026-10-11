import CryptoJS from 'crypto-js';

/**
 * Website session for end users (bp_session cookie).
 *
 * Format: v1|<user_id>|<expires_at>|<session_version>|<hmac>
 * Signed with SESSION_SECRET, or (when unset) a purpose-scoped key
 * derived via HMAC from an existing server secret so deployments
 * keep working without new env vars.
 *
 * Mini app requests keep using per-request initData; this cookie is
 * only for browser (website) sessions. session_version on the users
 * row invalidates every issued cookie when bumped.
 */

export const SESSION_COOKIE = 'bp_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
/** Set by the auth callback for password-reset links; gates the
 *  no-current-password update path for 30 minutes. */
export const RECOVERY_MARKER_COOKIE = 'bp_recovery';
export const RECOVERY_MARKER_TTL_SECONDS = 30 * 60;

let cachedSecret: string | null | undefined;

function getSecret(): string {
  if (cachedSecret) return cachedSecret;

  const explicit = process.env.SESSION_SECRET;
  if (explicit && explicit.length >= 16) {
    cachedSecret = explicit;
    return cachedSecret;
  }

  // HKDF-style expansion: a labeled HMAC of an existing server secret.
  const master = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.BOT_TOKEN || '';
  if (!master) {
    throw new Error('Session secret not configured: set SESSION_SECRET');
  }
  cachedSecret = CryptoJS.HmacSHA256('bp_session/v1', master).toString(CryptoJS.enc.Hex);
  return cachedSecret;
}

export function createSessionToken(userId: string, sessionVersion: number): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `v1|${userId}|${exp}|${sessionVersion}`;
  const sig = CryptoJS.HmacSHA256(payload, getSecret()).toString(CryptoJS.enc.Hex);
  return `${payload}|${sig}`;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function verifySessionToken(token: string): { userId: string; version: number } | null {
  const parts = token.split('|');
  if (parts.length !== 5) return null;
  const [v, userId, expStr, verStr, sig] = parts;
  if (v !== 'v1') return null;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;

  const exp = parseInt(expStr, 10);
  const version = parseInt(verStr, 10);
  if (!Number.isFinite(exp) || !Number.isFinite(version)) return null;
  if (Math.floor(Date.now() / 1000) > exp) return null;

  const payload = `${v}|${userId}|${expStr}|${verStr}`;
  const expected = CryptoJS.HmacSHA256(payload, getSecret()).toString(CryptoJS.enc.Hex);
  if (!timingSafeEqual(expected, sig)) return null;

  return { userId, version };
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

/**
 * Signed password-recovery marker (bp_recovery). Carries the auth user
 * id + expiry under the session HMAC so it cannot be forged by a client
 * that only holds an old login session.
 * Format: r1|<auth_user_id>|<expires_at>|<hmac>
 */
export function createRecoveryMarker(authUserId: string): string {
  const exp = Math.floor(Date.now() / 1000) + RECOVERY_MARKER_TTL_SECONDS;
  const payload = `r1|${authUserId}|${exp}`;
  const sig = CryptoJS.HmacSHA256(payload, getSecret()).toString(CryptoJS.enc.Hex);
  return `${payload}|${sig}`;
}

export function verifyRecoveryMarker(token: string | undefined, authUserId: string): boolean {
  if (!token) return false;
  const parts = token.split('|');
  if (parts.length !== 4) return false;
  const [v, userId, expStr, sig] = parts;
  if (v !== 'r1' || !userId || userId !== authUserId) return false;
  const exp = parseInt(expStr, 10);
  if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return false;
  const expected = CryptoJS.HmacSHA256(`r1|${userId}|${expStr}`, getSecret()).toString(CryptoJS.enc.Hex);
  return timingSafeEqual(expected, sig);
}
