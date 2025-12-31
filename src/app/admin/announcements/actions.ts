'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/utils/auth';

export async function createAnnouncement(data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('announcements').insert(data);
  if (error) throw error;

  revalidatePath('/admin/announcements');
}

export async function updateAnnouncement(id: string, data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('announcements').update(data).eq('id', id);
  if (error) throw error;

  revalidatePath('/admin/announcements');
}

export async function deleteAnnouncement(id: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) throw error;

  revalidatePath('/admin/announcements');
}
