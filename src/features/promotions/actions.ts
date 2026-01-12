'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function createPromotion(data: any) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'promotions')) {
      throw new Error('Unauthorized');
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('promos')
      .insert([data]);

    if (error) throw error;

    revalidatePath('/admin/promotions');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Create Promotion Error:', error);
    return { success: false, error: error.message || 'Failed to create promotion' };
  }
}

export async function updatePromotion(code: string, data: any) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'promotions')) {
      throw new Error('Unauthorized');
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('promos')
      .update(data)
      .eq('code', code);

    if (error) throw error;

    revalidatePath('/admin/promotions');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Update Promotion Error:', error);
    return { success: false, error: error.message || 'Failed to update promotion' };
  }
}

export async function deletePromotion(code: string) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'promotions')) {
      throw new Error('Unauthorized');
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('promos')
      .delete()
      .eq('code', code);

    if (error) throw error;

    revalidatePath('/admin/promotions');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('Delete Promotion Error:', error);
    return { success: false, error: error.message || 'Failed to delete promotion' };
  }
}
