import { NextResponse } from 'next/server'
import { syncProviderBalance } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  
  const pid = Number(params.id)
  
  try {
    const balData = await syncProviderBalance(pid)
    return NextResponse.json(balData)
  } catch (error: any) {
    console.error(`Balance sync error for provider ${pid}:`, error)
    return NextResponse.json({ error: error.message || 'Failed to sync balance' }, { status: 500 })
  }
}
