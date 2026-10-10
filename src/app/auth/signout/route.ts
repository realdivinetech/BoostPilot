import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session'

export async function POST(req: Request) {
  const supabase = await createClient()
  await supabase.auth.signOut()
  const res = NextResponse.redirect(new URL('/login', req.url))
  res.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0))
  return res
}
