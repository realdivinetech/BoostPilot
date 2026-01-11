'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function createAnnouncement(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const { error } = await admin.from('announcements').insert(data);
    if (error) {
      console.error('[AdminAction] Error creating announcement:', error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/announcements');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] createAnnouncement failed:', error);
    throw error;
  }
}

export async function updateAnnouncement(id: string, data: any) {
  try {
    const { role, user } = await getAdminContext();
    if (!canAccess(role, 'announcements')) {
      console.error(`[AdminAction] Unauthorized attempt to updateAnnouncement by ${user?.email || 'unknown'}`);
      throw new Error('Unauthorized');
    }

    const admin = createAdminClient();
    console.log(`[AdminAction] Updating announcement ${id}`, data);
    const { error } = await admin.from('announcements').update(data).eq('id', id);
    if (error) {
      console.error(`[AdminAction] Error updating announcement ${id}:`, error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/announcements');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error(`[AdminAction] updateAnnouncement failed:`, error);
    throw error;
  }
}

export async function deleteAnnouncement(id: string) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const { error } = await admin.from('announcements').delete().eq('id', id);
    if (error) {
      console.error('[AdminAction] Error deleting announcement:', error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/announcements');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] deleteAnnouncement failed:', error);
    throw error;
  }
}
