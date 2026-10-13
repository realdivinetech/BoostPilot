'use server'

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

import { getAdminContext, canAccess } from '@/lib/auth';

const VALID_SERVICE_FIELDS = [
  'name', 'category', 'rate_per_1000_base', 'min_qty', 'max_qty', 
  'is_active', 'provider_id', 'provider_service_id', 'markup_pct', 
  'eta_hint', 'delivery_time', 'platform_id', 'category_id', 
  'icon', 'sort_order', 'description', 'popularity', 
  'has_refill', 'refill_days', 'is_price_locked', 'has_cancel', 'has_drip', 'type', 
  'extra_parameters', 'field_labels', 'field_descriptions', 'required_fields'
];

function sanitizeServiceData(data: any) {
  const sanitized: any = {};
  VALID_SERVICE_FIELDS.forEach(field => {
    if (field in data) {
      sanitized[field] = data[field];
    }
  });
  return sanitized;
}

import { importProviderServices } from '@/lib/providers/sync';

export async function importServices(
  providerId: number, 
  serviceIds: string[], 
  autoCreateCategories: boolean = true,
  platformId?: number
) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    // In a serverless environment, fire-and-forget fetch often fails because the 
    // execution context is destroyed when the response is sent.
    // To fix this, we'll use the imported function directly if we're in a server action,
    // but we'll still keep the API route for other potential uses.
    
    // We'll perform the import directly here
    const importedCount = await importProviderServices(providerId, serviceIds, autoCreateCategories, platformId);

    revalidatePath('/admin/services');
    revalidatePath('/admin/providers');

    return { 
      success: true, 
      message: `Successfully imported ${importedCount} services`,
      count: importedCount
    };
  } catch (error: any) {
    console.error('[AdminAction] importServices failed:', error);
    return { success: false, error: error.message };
  }
}

export async function createService(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();

    // Handle automatic category creation if category_name is provided but category_id is missing
    if (!data.category_id && data.category && data.platform_id) {
      const { data: existingCat } = await admin
        .from('categories')
        .select('id')
        .eq('name', data.category)
        .eq('platform_id', data.platform_id)
        .maybeSingle();

      if (existingCat) {
        data.category_id = existingCat.id;
      } else {
        const { data: newCat, error: catErr } = await admin
          .from('categories')
          .insert({
            name: data.category,
            platform_id: data.platform_id,
            is_active: true,
            sort_order: 0,
            markup_pct: 0
          })
          .select()
          .single();

        if (catErr) {
          console.error('[AdminAction] Error creating auto-category:', catErr);
        } else if (newCat) {
          data.category_id = newCat.id;
        }
      }
    }

    const sanitizedData = sanitizeServiceData(data);
    const { error } = await admin.from('services').insert(sanitizedData);
    if (error) {
      console.error('[AdminAction] Error creating service:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] createService failed:', error);
    throw error;
  }
}

export async function updateService(id: number, data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizeServiceData(data);
    console.debug('[AdminAction] Updating service:', { id, sanitizedData });
    const { error } = await admin.from('services').update(sanitizedData).eq('id', id);
    if (error) {
      console.error('[AdminAction] Error updating service:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    console.debug('[AdminAction] Service updated and path revalidated');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] updateService failed:', error);
    throw error;
  }
}

export async function deleteService(id: number) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const { error } = await admin.from('services').delete().eq('id', id);
    if (error) {
      console.error('[AdminAction] Error deleting service:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] deleteService failed:', error);
    throw error;
  }
}

export async function bulkServicesAction(ids: number[], action: 'enable' | 'disable' | 'delete') {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    if (!Array.isArray(ids)) throw new Error('Invalid selection');

    const uniqueIds = Array.from(new Set(ids)).filter((id) => Number.isInteger(id));
    if (uniqueIds.length === 0) throw new Error('No services selected');

    const admin = createAdminClient();

    if (action === 'delete') {
      const { error } = await admin.from('services').delete().in('id', uniqueIds);
      if (error) {
        console.error('[AdminAction] Error bulk deleting services:', error);
        throw new Error(error.message);
      }
    } else {
      const { error } = await admin
        .from('services')
        .update({ is_active: action === 'enable' })
        .in('id', uniqueIds);
      if (error) {
        console.error('[AdminAction] Error bulk updating services:', error);
        throw new Error(error.message);
      }
    }

    revalidatePath('/admin/services');
    return { success: true, count: uniqueIds.length };
  } catch (error: any) {
    console.error('[AdminAction] bulkServicesAction failed:', error);
    throw error;
  }
}

export async function resetServiceHealth(id: number) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    
    // Log history
    const { data: svc } = await admin.from('services').select('health_status, health_metrics').eq('id', id).single();
    if (svc) {
      await admin.from('service_health_history').insert({
        service_id: id,
        old_status: svc.health_status,
        new_status: 'GOOD',
        metrics: svc.health_metrics || {},
        reason: 'Manual Admin Reset'
      });
    }

    const { error } = await admin.from('services').update({
      health_status: 'GOOD',
      health_metrics: {
        avg_completion_time: 0,
        success_rate: 100,
        sample_size: 0,
        last_updated: new Date().toISOString(),
        manual_reset: true
      }
    }).eq('id', id);

    if (error) throw new Error(error.message);
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] resetServiceHealth failed:', error);
    throw error;
  }
}
