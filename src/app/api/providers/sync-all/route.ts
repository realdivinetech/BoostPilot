import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncProviderServices } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  if (!canViewProviders(auth.role ?? null)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  
  const admin = createAdminClient()
  const { data: providers } = await admin.from('providers').select('id, name')
  
  if (!providers || providers.length === 0) {
    return NextResponse.json({ updated: 0, providers: 0 })
  }
  
  let totalUpdated = 0
  let totalInserted = 0
  const results = await Promise.allSettled(
    providers.map(p => syncProviderServices(p.id, true))
  )

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      totalUpdated += result.value.updated
      totalInserted += result.value.inserted
    } else {
      console.error(`Failed to sync provider ${providers[index].name}:`, result.reason)
    }
  })

  return NextResponse.json({ 
    updated: totalUpdated, 
    inserted: totalInserted,
    providers: providers.length 
  })
}
