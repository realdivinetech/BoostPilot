import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { addOrder } from '@/lib/providers/adapters'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const payload = await req.json().catch(() => ({}))
  const service = String(payload?.service || payload?.provider_service_id || '')
  const link = String(payload?.link || '')
  const quantity = Number(payload?.quantity || 0)
  const runs = payload?.runs ? Number(payload.runs) : undefined
  const interval = payload?.interval ? Number(payload.interval) : undefined
  if (!service || !link || !quantity) {
    return NextResponse.json({ error: 'Missing service, link or quantity' }, { status: 400 })
  }
  try {
    const result = await addOrder(prov as any, { service, link, quantity, runs, interval })
    // Log interaction (mask key)
    const reqParams = { key: '***', action: 'add', service, link, quantity, runs, interval }
    try {
      // Using admin client for internal logging to bypass RLS
      await admin.from('private.provider_logs').insert({
        provider_id: prov.id,
        request: { url: (prov as any).api_url, params: reqParams },
        response: result.raw,
        status_code: result.order ? 200 : 502,
      })
    } catch {}
    if (!result.order) {
      return NextResponse.json({ error: 'Order failed', response: result.raw }, { status: 502 })
    }
    return NextResponse.json({ order: result.order, response: result.raw })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Order error' }, { status: 500 })
  }
}
