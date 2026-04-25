import { NextResponse } from 'next/server'
import { syncProviderServices } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'
import { revalidatePath } from 'next/cache'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  
  const resolvedParams = await params
  const pid = Number(resolvedParams.id)
  
  if (isNaN(pid)) {
    return NextResponse.json({ error: 'Invalid provider ID' }, { status: 400 })
  }
  
  try {
    const updated = await syncProviderServices(pid)
    
    return NextResponse.json({ updated })
  } catch (error: any) {
    console.error(`Sync error for provider ${pid}:`, error)
    return NextResponse.json({ error: error.message || 'Failed to sync services' }, { status: 500 })
  }
}
