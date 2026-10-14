'use server'

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

const VALID_PLATFORM_FIELDS = ['name', 'markup_pct', 'is_active', 'icon', 'sort_order'];

function sanitizePlatformData(data: any) {
  const sanitized: any = {};
  VALID_PLATFORM_FIELDS.forEach(field => {
    if (field in data) sanitized[field] = data[field];
  });
  return sanitized;
}

export async function createPlatform(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizePlatformData(data);
    const { error } = await admin.from('platforms').insert(sanitizedData);
    if (error) {
      console.error('[AdminAction] Error creating platform:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] createPlatform failed:', error);
    throw error;
  }
}

export async function updatePlatform(id: number, data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizePlatformData(data);
    console.debug('[AdminAction] Updating platform:', { id, sanitizedData });
    const { error } = await admin.from('platforms').update(sanitizedData).eq('id', id);
    if (error) {
      console.error('[AdminAction] Error updating platform:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    console.debug('[AdminAction] Platform updated and path revalidated');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] updatePlatform failed:', error);
    throw error;
  }
}

export async function bulkPlatformsAction(ids: number[], action: 'enable' | 'disable' | 'delete') {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    if (!Array.isArray(ids)) throw new Error('Invalid selection');

    const uniqueIds = Array.from(new Set(ids)).filter((id) => Number.isInteger(id));
    if (uniqueIds.length === 0) throw new Error('No platforms selected');

    const admin = createAdminClient();

    if (action === 'delete') {
      const { error } = await admin.from('platforms').delete().in('id', uniqueIds);
      if (error) {
        console.error('[AdminAction] Error bulk deleting platforms:', error);
        if (error.code === '23503') {
          throw new Error('Cannot delete platform(s): they are currently being used by services or categories. Please delete those first.');
        }
        throw new Error(error.message);
      }
    } else {
      const { error } = await admin
        .from('platforms')
        .update({ is_active: action === 'enable' })
        .in('id', uniqueIds);
      if (error) {
        console.error('[AdminAction] Error bulk updating platforms:', error);
        throw new Error(error.message);
      }
    }

    revalidatePath('/admin/services');
    return { success: true, count: uniqueIds.length };
  } catch (error: any) {
    console.error('[AdminAction] bulkPlatformsAction failed:', error);
    throw error;
  }
}

export async function deletePlatform(id: number) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const { error } = await admin.from('platforms').delete().eq('id', id);
    if (error) {
      console.error('[AdminAction] Error deleting platform:', error);
      if (error.code === '23503') {
        throw new Error('Cannot delete platform: It is currently being used by services or categories. Please delete them first.');
      }
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] deletePlatform failed:', error);
    throw error;
  }
}
