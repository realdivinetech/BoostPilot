import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { listServices, getService } from '@/utils/providers/adapters'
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
  const services = await listServices(prov as any)
  return NextResponse.json({ services })
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  const supabase = createClient()
  const pid = Number(params.id)
  const { data: prov, error } = await supabase.from('providers').select('id,name,api_url,api_key').eq('id', pid).maybeSingle()
  if (error || !prov) {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  const payload = await req.json().catch(() => ({}))
  const serviceId = String(payload?.provider_service_id || '')
  if (!serviceId) {
    return NextResponse.json({ error: 'Missing provider_service_id' }, { status: 400 })
  }
  const svc = await getService(prov as any, serviceId)
  if (!svc) {
    return NextResponse.json({ error: 'Service not found from provider' }, { status: 404 })
  }
  return NextResponse.json({ service: svc })
}
