import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { listServices, getService } from '@/lib/providers/adapters'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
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
  const services = await listServices(prov as any)
  return NextResponse.json({ services })
}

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
