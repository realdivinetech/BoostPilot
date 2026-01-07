'use server'

import { createClient } from '@/lib/supabase/server';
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
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const sanitizedData = sanitizeCategoryData(data);
  const { error } = await supabase.from('categories').insert(sanitizedData);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function updateCategory(id: number, data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const sanitizedData = sanitizeCategoryData(data);
  const { error } = await supabase.from('categories').update(sanitizedData).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function deleteCategory(id: number) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}
