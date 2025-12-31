import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { listServices } from '@/lib/providers/adapters'
import { requireAdminAuth } from '@/lib/api/auth'

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response
  const supabase = createClient()
  const pid = Number(params.id)
  const { data: prov, error } = await supabase.from('providers').select('id,name,api_url,api_key').eq('id', pid).maybeSingle()
  if (error || !prov) {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  const services = await listServices(prov as any)
  let inserted = 0
  let updated = 0
  for (const s of services) {
    const { data: existing } = await supabase
      .from('services')
      .select('id')
      .eq('provider_id', prov.id)
      .eq('provider_service_id', s.provider_service_id)
      .maybeSingle()
    const row = {
      name: s.name,
      category: s.category,
      rate_per_1000_base: s.rate_per_1000_base,
      min_qty: s.min_qty,
      max_qty: s.max_qty,
      description: s.description || null,
      eta_hint: s.delivery_time || null,
      provider_id: prov.id,
      provider_service_id: s.provider_service_id,
      is_active: true,
    }
    if (existing?.id) {
      const { error: upErr } = await supabase.from('services').update(row).eq('id', existing.id)
      if (!upErr) updated++
    } else {
      const { error: inErr } = await supabase.from('services').insert(row)
      if (!inErr) inserted++
    }
  }
  return NextResponse.json({ inserted, updated })
}
