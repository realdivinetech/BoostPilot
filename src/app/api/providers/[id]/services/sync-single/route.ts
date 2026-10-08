import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'
import { NormalizedService } from '@/lib/providers/adapters'
import { findOrCreatePlatformAndCategory } from '@/lib/providers/sync'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  if (!canViewProviders(auth.role ?? null)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const pid = Number(id)
  
  if (isNaN(pid)) {
    return NextResponse.json({ error: 'Invalid provider ID' }, { status: 400 })
  }

  const admin = createAdminClient()
  const service: NormalizedService = await req.json()

  if (!service || !service.provider_service_id) {
    return NextResponse.json({ error: 'Invalid service data' }, { status: 400 })
  }

  const { platformId, categoryId } = await findOrCreatePlatformAndCategory(service.name, service.category);

  // Check if service already exists
  const { data: existing } = await admin
    .from('services')
    .select('id')
    .eq('provider_id', pid)
    .eq('provider_service_id', service.provider_service_id)
    .maybeSingle()

  const row = {
    name: service.name,
    category: service.category,
    rate_per_1000_base: service.rate_per_1000_base,
    min_qty: service.min_qty,
    max_qty: service.max_qty,
    description: service.description || null,
    eta_hint: service.delivery_time || null,
    provider_id: pid,
    provider_service_id: service.provider_service_id,
    is_active: true,
    platform_id: platformId,
    category_id: categoryId
  }

  if (existing?.id) {
    const { error: upErr } = await admin
      .from('services')
      .update(row)
      .eq('id', existing.id)
    
    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 })
    }
    return NextResponse.json({ status: 'updated', id: existing.id })
  } else {
    const { data: inserted, error: inErr } = await admin
      .from('services')
      .insert(row)
      .select('id')
      .single()
    
    if (inErr) {
      return NextResponse.json({ error: inErr.message }, { status: 500 })
    }
    return NextResponse.json({ status: 'inserted', id: inserted.id })
  }
}
