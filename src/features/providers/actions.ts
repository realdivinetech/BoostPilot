'use server'

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

export async function createProvider(data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('providers').insert(data);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath('/admin/providers');
}

export async function updateProvider(id: number, data: any) {
  const supabase = createClient();
  const { error } = await supabase.from('providers').update(data).eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath('/admin/providers');
}

export async function deleteProvider(id: number) {
  const supabase = createClient();
  const { error } = await supabase.from('providers').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
  revalidatePath('/admin/providers');
}
