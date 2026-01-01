import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAdminAuth } from '@/lib/api/auth'
import { refreshFXRates } from '@/features/fx/actions'

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response

  try {
    const result = await refreshFXRates()
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }
    return NextResponse.json({ success: true, updated_at: new Date().toISOString() })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'FX refresh error' }, { status: 500 })
  }
}
