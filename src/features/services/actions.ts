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

export async function createService(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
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
    const { error } = await admin.from('services').update(sanitizedData).eq('id', id);
    if (error) {
      console.error('[AdminAction] Error updating service:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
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
