import { NextResponse } from 'next/server'
import { syncProviderServices } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'
import { revalidatePath } from 'next/cache'

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  
  const pid = Number(params.id)
  
  try {
    const updated = await syncProviderServices(pid)
    
    // Revalidate Miniapp cache
    revalidatePath('/api/miniapp/init');

    return NextResponse.json({ updated })
  } catch (error: any) {
    console.error(`Sync error for provider ${pid}:`, error)
    return NextResponse.json({ error: error.message || 'Failed to sync services' }, { status: 500 })
  }
}
