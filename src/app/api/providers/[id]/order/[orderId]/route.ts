import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { orderStatus } from '@/lib/providers/adapters'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'

export async function GET(req: Request, { params }: { params: Promise<{ id: string, orderId: string }> }) {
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

  const admin = createAdminClient()
  const { data: prov, error } = await admin
    .from('providers')
    .select('id,name,api_url,api_key')
    .eq('id', pid)
    .maybeSingle()
  
  if (error) {
    return NextResponse.json({ error: `Database error: ${error.message}` }, { status: 500 })
  }

  if (!prov) {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  try {
    const data = await orderStatus(prov as any, resolvedParams.orderId)
    return NextResponse.json({ status: data })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Status error' }, { status: 500 })
  }
}
