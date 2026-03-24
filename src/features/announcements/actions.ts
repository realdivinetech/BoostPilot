'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

const VALID_ANNOUNCEMENT_FIELDS = ['title', 'content', 'type', 'is_active'];

function sanitizeAnnouncementData(data: any) {
  const sanitized: any = {};
  VALID_ANNOUNCEMENT_FIELDS.forEach(field => {
    if (field in data) {
      sanitized[field] = data[field];
    }
  });
  // Validate required fields
  if (!sanitized.title || typeof sanitized.title !== 'string' || sanitized.title.trim().length === 0) {
    throw new Error('Title is required and must be a non-empty string');
  }
  if (!sanitized.content || typeof sanitized.content !== 'string' || sanitized.content.trim().length === 0) {
    throw new Error('Content is required and must be a non-empty string');
  }
  // Trim strings
  sanitized.title = String(sanitized.title).trim().substring(0, 500);
  sanitized.content = String(sanitized.content).trim().substring(0, 5000);
  // Validate type enum
  const validTypes = ['info', 'warning', 'success', 'promotion'];
  if (sanitized.type && !validTypes.includes(sanitized.type)) {
    throw new Error('Invalid announcement type');
  }
  return sanitized;
}

export async function createAnnouncement(data: any) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'announcements')) throw new Error('Unauthorized');

    const sanitizedData = sanitizeAnnouncementData(data);
    
    const admin = createAdminClient();
    const { error } = await admin.from('announcements').insert(sanitizedData);
    if (error) {
      console.error('[AdminAction] Error creating announcement:', error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/announcements');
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

    const sanitizedData = sanitizeAnnouncementData(data);
    
    const admin = createAdminClient();
    console.log(`[AdminAction] Updating announcement ${id}`, { id, sanitizedFields: Object.keys(sanitizedData) });
    const { error } = await admin.from('announcements').update(sanitizedData).eq('id', id);
    if (error) {
      console.error(`[AdminAction] Error updating announcement ${id}:`, error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/announcements');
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
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] deleteAnnouncement failed:', error);
    throw error;
  }
}

export async function markAnnouncementAsViewed(announcementId: string, userId: string) {
  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from('announcement_views')
      .upsert({ user_id: userId, announcement_id: announcementId }, { onConflict: 'user_id,announcement_id' });
    
    if (error) {
      console.error('[Action] Error marking announcement as viewed:', error);
      throw new Error(error.message);
    }

    return { success: true };
  } catch (error: any) {
    console.error('[Action] markAnnouncementAsViewed failed:', error);
    throw error;
  }
}
