'use server';

import { createClient } from '@/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/utils/auth';

export async function updateOrderStatus(id: string, status: string) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'orders')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('orders').update({ status }).eq('id', id);
  if (error) throw error;

  revalidatePath('/admin/orders');
}
