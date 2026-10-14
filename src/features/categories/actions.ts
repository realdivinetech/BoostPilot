'use server'

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

const VALID_CATEGORY_FIELDS = ['name', 'platform_id', 'markup_pct', 'is_active', 'icon', 'sort_order', 'default_sort'];

function sanitizeCategoryData(data: any) {
  const sanitized: any = {};
  VALID_CATEGORY_FIELDS.forEach(field => {
    if (field in data) sanitized[field] = data[field];
  });
  return sanitized;
}

export async function createCategory(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizeCategoryData(data);
    const { error } = await admin.from('categories').insert(sanitizedData);
    if (error) {
      console.error('[AdminAction] Error creating category:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] createCategory failed:', error);
    throw error;
  }
}

export async function updateCategory(id: number, data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const sanitizedData = sanitizeCategoryData(data);
    const { error } = await admin.from('categories').update(sanitizedData).eq('id', id);
    if (error) {
      console.error('[AdminAction] Error updating category:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] updateCategory failed:', error);
    throw error;
  }
}

export async function bulkCategoriesAction(ids: number[], action: 'enable' | 'disable' | 'delete') {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    if (!Array.isArray(ids)) throw new Error('Invalid selection');

    const uniqueIds = Array.from(new Set(ids)).filter((id) => Number.isInteger(id));
    if (uniqueIds.length === 0) throw new Error('No categories selected');

    const admin = createAdminClient();

    if (action === 'delete') {
      const { error } = await admin.from('categories').delete().in('id', uniqueIds);
      if (error) {
        console.error('[AdminAction] Error bulk deleting categories:', error);
        throw new Error(error.message);
      }
    } else {
      const { error } = await admin
        .from('categories')
        .update({ is_active: action === 'enable' })
        .in('id', uniqueIds);
      if (error) {
        console.error('[AdminAction] Error bulk updating categories:', error);
        throw new Error(error.message);
      }
    }

    revalidatePath('/admin/services');
    return { success: true, count: uniqueIds.length };
  } catch (error: any) {
    console.error('[AdminAction] bulkCategoriesAction failed:', error);
    throw error;
  }
}

export async function deleteCategory(id: number) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'services')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const { error } = await admin.from('categories').delete().eq('id', id);
    if (error) {
      console.error('[AdminAction] Error deleting category:', error);
      throw new Error(error.message);
    }
    revalidatePath('/admin/services');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] deleteCategory failed:', error);
    throw error;
  }
}
