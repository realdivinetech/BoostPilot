'use server'

import { createClient } from '@/lib/supabase/server';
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
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const sanitizedData = sanitizePlatformData(data);
  const { error } = await supabase.from('platforms').insert(sanitizedData);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function updatePlatform(id: number, data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const sanitizedData = sanitizePlatformData(data);
  const { error } = await supabase.from('platforms').update(sanitizedData).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function deletePlatform(id: number) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'services')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('platforms').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}
