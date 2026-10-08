import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncProviderBalance } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'
import { requireCronAuth } from '@/lib/api/cron'
import { canViewProviders } from '@/lib/auth-shared'

/**
 * Sync balances for all providers.
 * This can be called by a cron job to keep provider balances up to date.
 */
export async function POST(req: Request) {
  // Admin session first, then the shared fail-closed cron credential.
  const auth = await requireAdminAuth(req)
  let isAdminPath = auth.ok
  if (!auth.ok) {
    const cronAuth = requireCronAuth(req)
    if (cronAuth) {
      return cronAuth
    }
    isAdminPath = false
  }
  if (isAdminPath && !canViewProviders(auth.role ?? null)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const admin = createAdminClient()
  const { data: providers } = await admin.from('providers').select('id, name')
  
  if (!providers || providers.length === 0) {
    return NextResponse.json({ updated: 0 })
  }
  
  const results = await Promise.allSettled(
    providers.map(p => syncProviderBalance(p.id))
  )

  const successful = results.filter(r => r.status === 'fulfilled').length
  const failed = results.filter(r => r.status === 'rejected').length

  return NextResponse.json({ 
    total: providers.length,
    successful,
    failed
  })
}
