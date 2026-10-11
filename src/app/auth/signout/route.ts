import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { RECOVERY_MARKER_COOKIE, SESSION_COOKIE, sessionCookieOptions } from '@/lib/session'

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    await supabase.auth.signOut()
  } catch {
    // Continue with local cookie cleanup even if Supabase is unreachable.
  }
  const res = NextResponse.redirect(new URL('/login', req.url))
  res.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0))
  res.cookies.set(RECOVERY_MARKER_COOKIE, '', sessionCookieOptions(0))
  return res
}
