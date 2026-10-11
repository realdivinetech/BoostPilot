import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { appUrl, resolveAccountRow } from '@/lib/auth/account';
import {
  createSessionToken,
  createRecoveryMarker,
  RECOVERY_MARKER_COOKIE,
  RECOVERY_MARKER_TTL_SECONDS,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Only allow same-site paths as redirect targets. */
function safeNext(raw: string | null): string {
  if (!raw) return '/miniapp';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/miniapp';
  return raw;
}

function baseOrigin(req: NextRequest): string {
  const fromEnv = appUrl();
  if (fromEnv) return fromEnv;
  return req.nextUrl.origin;
}

function withParams(path: string, params: Record<string, string>): string {
  const sep = path.includes('?') ? '&' : '?';
  const qs = new URLSearchParams(params).toString();
  return `${path}${sep}${qs}`;
}

/**
 * GET /api/app/auth/callback?code=...&next=...
 * Landing point for Supabase email links (verification + password
 * reset). Exchanges the PKCE code, resolves/creates the public.users
 * row, issues the website session cookie and continues to `next`.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const next = safeNext(url.searchParams.get('next'));
  const origin = baseOrigin(req);

  if (!code) {
    return NextResponse.redirect(`${origin}${withParams(next, { auth_error: 'missing_code' })}`);
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      console.error('Auth callback exchange failed:', error?.message);
      return NextResponse.redirect(`${origin}${withParams(next, { auth_error: 'expired_link' })}`);
    }

    const admin = createAdminClient();
    const meta = (data.user.user_metadata as any) || {};
    const row = await resolveAccountRow(admin, {
      authUserId: data.user.id,
      email: data.user.email || '',
      emailVerified: !!data.user.email_confirmed_at,
      firstName: meta.first_name,
      lastName: meta.last_name,
      pendingLinkId: meta.pending_link_user_id || null,
    });

    const res = NextResponse.redirect(`${origin}${withParams(next, { verified: '1' })}`);
    res.cookies.set(SESSION_COOKIE, createSessionToken(row.id, row.session_version ?? 1), sessionCookieOptions());
    // Password-reset landing: arm the signed recovery marker so the reset
    // page may change the password without the current one (30 min window).
    if (next.startsWith('/miniapp/reset') && data.user.email_confirmed_at) {
      res.cookies.set(
        RECOVERY_MARKER_COOKIE,
        createRecoveryMarker(data.user.id),
        sessionCookieOptions(RECOVERY_MARKER_TTL_SECONDS),
      );
    }
    return res;
  } catch (e: any) {
    console.error('Auth callback failed:', e);
    let target = 'auth_error';
    if (e?.message === 'account_conflict') target = 'account_conflict';
    else if (e?.message === 'lookup_failed' || e?.message === 'create_failed' || e?.message === 'update_failed') {
      target = 'account_setup_failed';
    }
    return NextResponse.redirect(`${origin}${withParams(next, { auth_error: target })}`);
  }
}
