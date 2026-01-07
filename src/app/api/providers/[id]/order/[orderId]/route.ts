import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { orderStatus } from '@/lib/providers/adapters'
import { requireAdminAuth } from '@/lib/api/auth'

export async function GET(req: Request, { params }: { params: { id: string, orderId: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  
  const supabase = createClient()
  const admin = createAdminClient()
  const pid = Number(params.id)
  
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', pid)
    .maybeSingle()
  if (error || !prov) {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  try {
    const data = await orderStatus(prov as any, params.orderId)
    return NextResponse.json({ status: data })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Status error' }, { status: 500 })
  }
}
