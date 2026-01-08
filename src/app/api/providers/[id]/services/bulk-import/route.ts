import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminAuth } from '@/lib/api/auth'
import { NormalizedService } from '@/lib/providers/adapters'
import { findOrCreatePlatformAndCategory } from '@/lib/providers/sync'

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdminAuth(req)
  if (!auth.ok) return auth.response

  const admin = createAdminClient()
  const pid = Number(params.id)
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
  const platformCache = new Map<string, number>();
  const categoryCache = new Map<string, number>();

  const servicesToUpsert = [];

  for (const service of services) {
    try {
      const { platformId, categoryId } = await findOrCreatePlatformAndCategory(service.name, service.category);
      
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
    // We use upsert with onConflict on provider_id and provider_service_id
    // But since we don't have a unique constraint on those two yet in the schema, 
    // we have to check for existing IDs first or rely on the fact that upsert 
    // without a constraint will just insert unless we provide the primary key 'id'.
    
    // To properly update, we need to match existing services by (provider_id, provider_service_id)
    const { data: existingServices } = await admin
      .from('services')
      .select('id, provider_service_id')
      .eq('provider_id', pid);

    const existingMap = new Map(existingServices?.map(s => [s.provider_service_id, s.id]) || []);

    const finalData = servicesToUpsert.map(s => {
      const existingId = existingMap.get(s.provider_service_id);
      if (existingId) {
        results.updated++;
        return { ...s, id: existingId };
      } else {
        results.inserted++;
        return s;
      }
    });

    const { error: upsertErr } = await admin
      .from('services')
      .upsert(finalData);

    if (upsertErr) {
      console.error('Bulk upsert failed:', upsertErr);
      return NextResponse.json({ error: upsertErr.message }, { status: 500 });
    }
  }

  return NextResponse.json(results);
}
