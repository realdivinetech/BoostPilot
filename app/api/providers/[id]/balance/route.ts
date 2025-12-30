import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { getBalance } from '@/utils/providers/adapters'
import { requireAdminAuth } from '@/utils/api/auth'

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  const supabase = createClient()
  const pid = Number(params.id)
  const { data: prov, error } = await supabase.from('providers').select('id,name,api_url,api_key').eq('id', pid).maybeSingle()
  if (error || !prov) {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  try {
    const bal = await getBalance(prov as any)
    if (!bal) {
      return NextResponse.json({ error: 'Balance unavailable' }, { status: 502 })
    }
    await supabase.from('provider_balances').insert({
      provider_id: prov.id,
      balance: bal.balance,
      currency: bal.currency || 'USD',
      fetched_at: new Date().toISOString(),
    })
    return NextResponse.json({ balance: bal.balance, currency: bal.currency || 'USD' })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Balance fetch error' }, { status: 500 })
  }
}
