'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function createAnnouncement(data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('announcements').insert(data);
  if (error) throw error;

  revalidatePath('/admin/announcements');
}

export async function updateAnnouncement(id: string, data: any) {
  let adminUser, role;
  try {
    const context = await getAdminContext();
    adminUser = context.user;
    role = context.role;
    console.log(`[AdminAction] updateAnnouncement admin context:`, { email: context.email, role });
  } catch (e) {
    console.error(`[AdminAction] Failed to get admin context for updateAnnouncement:`, e);
    throw new Error('Authentication failed');
  }

  if (!canAccess(role, 'announcements')) {
    console.error(`[AdminAction] Unauthorized attempt to updateAnnouncement by ${adminUser?.email || 'unknown'}`);
    throw new Error('Unauthorized');
  }

  const supabase = createClient();
  try {
    console.log(`[AdminAction] Updating announcement ${id}`, data);
    const { error } = await supabase.from('announcements').update(data).eq('id', id);
    if (error) {
      console.error(`[AdminAction] Error updating announcement ${id}:`, error);
      throw error;
    }

    console.log(`[AdminAction] Announcement ${id} updated successfully by ${adminUser?.email}`);
    revalidatePath('/admin/announcements');
  } catch (error: any) {
    console.error(`[AdminAction] updateAnnouncement failed:`, error);
    throw error;
  }
}

export async function deleteAnnouncement(id: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) throw error;

  revalidatePath('/admin/announcements');
}
