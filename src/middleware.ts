import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { validateTelegramInitData } from './lib/telegram'

export async function middleware(req: NextRequest) {
  const url = req.nextUrl
  const pathname = url.pathname

  // Special handling for miniapp - verify telegram init data if present
  if (pathname.startsWith('/miniapp')) {
    const initData = req.headers.get('x-telegram-init-data')
    if (initData && !validateTelegramInitData(initData)) {
       // Optional: We could redirect or block, but usually the API handles 401.
       // However, for the page itself, we might want to ensure it's at least potentially valid.
    }
    return NextResponse.next()
  }

  if (
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname === '/access-denied' ||
    pathname.startsWith('/about') ||
    pathname.startsWith('/contact') ||
    pathname.startsWith('/disclaimer') ||
    pathname.startsWith('/how-it-works') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/refunds') ||
    pathname.startsWith('/services') ||
    pathname.startsWith('/terms')
  ) {
    return NextResponse.next()
  }

  const res = NextResponse.next()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return req.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          res.cookies.set(name, value, options as any)
        },
        remove(name: string, options: CookieOptions) {
          res.cookies.set(name, '', options as any)
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (!user?.email) {
    return NextResponse.redirect(new URL('/login', req.url))
  }

  // Use a service role client to check roles, bypassing RLS
  const adminClient = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )

  const { data } = await adminClient
    .from('admin_roles')
    .select('role')
    .eq('email', user.email.toLowerCase())
    .maybeSingle()

  if (!data?.role) {
    if (pathname.startsWith('/admin')) {
      return NextResponse.redirect(new URL('/access-denied', req.url))
    }
    return NextResponse.next()
  }

  return res
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|tonconnect-manifest.json|api/tonconnect-manifest).*)'],
}
