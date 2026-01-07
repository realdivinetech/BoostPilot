import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { syncProviderBalance } from '@/lib/providers/sync'
import { requireAdminAuth } from '@/lib/api/auth'

/**
 * Sync balances for all providers.
 * This can be called by a cron job to keep provider balances up to date.
 */
export async function POST(req: Request) {
  // Check for admin auth OR a specific cron secret if we want to allow automated calls
  const auth = await requireAdminAuth(req)
  if (!auth.ok) {
    // Check for CRON_SECRET if not an admin
    const cronSecret = process.env.CRON_SECRET
    const authHeader = req.headers.get('Authorization')
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return auth.response
    }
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
