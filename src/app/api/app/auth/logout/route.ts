import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/app/auth/logout
 * Clears the website session cookie and any Supabase auth cookies.
 */
export async function POST() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut().catch(() => undefined);
  } catch {
    // Cookie store may be unavailable - the clear below still logs the user out.
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(0), maxAge: 0 });
  return res;
}
