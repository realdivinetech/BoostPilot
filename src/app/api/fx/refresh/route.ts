import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { requireAdminAuth } from '@/utils/api/auth'

export async function POST(req: Request) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response

  const supabase = createClient()
  try {
    const { data: rates } = await supabase.from('fx_rates').select('*')
    const now = new Date().toISOString()
    if (rates && rates.length > 0) {
      await supabase.from('fx_rates').update({ updated_at: now }).neq('id', -1)
    }
    return NextResponse.json({ success: true, updated_at: now })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'FX refresh error' }, { status: 500 })
  }
}
