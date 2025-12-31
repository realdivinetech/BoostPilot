'use server'

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function createPlatform(data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('platforms').insert(data);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function updatePlatform(id: number, data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('platforms').update(data).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}

export async function deletePlatform(id: number) {
  const supabase = createClient();
  const { error } = await supabase.from('platforms').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/services');
}
