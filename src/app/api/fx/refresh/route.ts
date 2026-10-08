import { NextResponse } from 'next/server'
import { requireAdminAuth } from '@/lib/api/auth'
import { canAccess } from '@/lib/auth-shared'
import { refreshFXRates } from '@/features/fx/actions'

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  if (!canAccess(auth.role ?? null, 'fx')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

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
