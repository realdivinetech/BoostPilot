'use server'

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

const VALID_PROVIDER_FIELDS = ['name', 'api_url', 'api_key', 'status', 'markup_pct', 'metadata'];

function sanitizeProviderData(data: any) {
  const sanitized: any = {};
  VALID_PROVIDER_FIELDS.forEach(field => {
    if (field in data) sanitized[field] = data[field];
  });
  return sanitized;
}

export async function createProvider(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'providers')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizeProviderData(data);
    const { error } = await admin.from('providers').insert(sanitizedData);
    if (error) {
      console.error('[AdminAction] Error creating provider:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/providers');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] createProvider failed:', error);
    throw error;
  }
}

export async function updateProvider(id: number, data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'providers')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizeProviderData(data);
    const { error } = await admin.from('providers').update(sanitizedData).eq('id', id);
    if (error) {
      console.error('[AdminAction] Error updating provider:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/providers');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] updateProvider failed:', error);
    throw error;
  }
}

export async function deleteProvider(id: number, force: boolean = false) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'providers')) throw new Error('Unauthorized');

    const admin = createAdminClient();

    // services.provider_id is ON DELETE CASCADE — deleting a provider silently
    // destroys its entire service catalog, so the first call only reports the
    // impact and the caller must come back with force=true.
    const { count } = await admin
      .from('services')
      .select('id', { count: 'exact', head: true })
      .eq('provider_id', id);

    if ((count ?? 0) > 0 && !force) {
      return { success: false, requiresForce: true, serviceCount: count ?? 0 };
    }

    const { error } = await admin.from('providers').delete().eq('id', id);
    if (error) {
      console.error('[AdminAction] Error deleting provider:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/providers');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] deleteProvider failed:', error);
    throw error;
  }
}
