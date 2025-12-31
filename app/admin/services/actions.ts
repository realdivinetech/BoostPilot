'use server'

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';

export async function createService(data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('services').insert(data);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath('/admin/services');
}

export async function updateService(id: number, data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('services').update(data).eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath('/admin/services');
}

export async function deleteService(id: number) {
  const supabase = createClient();
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath('/admin/services');
}
