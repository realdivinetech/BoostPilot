import { NextResponse } from 'next/server'
import { syncProviderBalance } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  if (!canViewProviders(auth.role ?? null)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  
  const resolvedParams = await params
  const pid = Number(resolvedParams.id)
  
  if (isNaN(pid)) {
    return NextResponse.json({ error: 'Invalid provider ID' }, { status: 400 })
  }
  
  try {
    const balData = await syncProviderBalance(pid)
    return NextResponse.json(balData)
  } catch (error: any) {
    console.error(`Balance sync error for provider ${pid}:`, error)
    return NextResponse.json({ error: error.message || 'Failed to sync balance' }, { status: 500 })
  }
}
