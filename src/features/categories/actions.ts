'use server'

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function createCategory(data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('categories').insert(data);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function updateCategory(id: number, data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('categories').update(data).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function deleteCategory(id: number) {
  const supabase = createClient();
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}
