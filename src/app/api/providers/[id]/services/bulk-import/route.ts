import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminAuth } from '@/lib/api/auth'
import { canViewProviders } from '@/lib/auth-shared'
import { NormalizedService } from '@/lib/providers/adapters'
import { findOrCreatePlatformAndCategory, PlatformCategoryCache } from '@/lib/providers/sync'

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
  const services: NormalizedService[] = await req.json()

  if (!Array.isArray(services) || services.length === 0) {
    return NextResponse.json({ error: 'Invalid services data' }, { status: 400 })
  }

  const results = {
    inserted: 0,
    updated: 0,
    failed: 0
  }

  // Cache platforms and categories to avoid redundant DB calls during bulk processing
  const pcCache: PlatformCategoryCache = { platforms: new Map(), categories: new Map() };

  const servicesToUpsert = [];

  for (const service of services) {
    try {
      const { platformId, categoryId } = await findOrCreatePlatformAndCategory(service.name, service.category, pcCache);
      
      servicesToUpsert.push({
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
        category_id: categoryId,
        updated_at: new Date().toISOString()
      });
    } catch (err) {
      console.error(`Failed to process service ${service.provider_service_id}:`, err);
      results.failed++;
    }
  }

  if (servicesToUpsert.length > 0) {
    // Using upsert with onConflict on provider_id and provider_service_id
    // This is now supported by a unique constraint in the database
    const { error: upsertErr } = await admin
      .from('services')
      .upsert(servicesToUpsert, { 
        onConflict: 'provider_id,provider_service_id',
        ignoreDuplicates: false 
      });

    if (upsertErr) {
      console.error('Bulk upsert failed:', upsertErr);
      return NextResponse.json({ error: upsertErr.message }, { status: 500 });
    }

    results.inserted = servicesToUpsert.length; // Approximate, as some might be updates
  }

  return NextResponse.json(results);
}
