'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function updateUser(id: string, data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'users')) throw new Error('Unauthorized');

  // Restrict sensitive updates to owner/admin
  const isElevatedAdmin = role === 'owner' || role === 'admin';
  
  if (data.loyalty_tier && !isElevatedAdmin) {
    throw new Error('Only owners and admins can change loyalty tiers');
  }

  const supabase = createClient();

  // If upgrading to Gold (Premium), ensure total_spent_usd is high enough
  // so the auto-tier trigger doesn't revert it.
  if (data.loyalty_tier === 'gold') {
    const { data: user } = await supabase.from('users').select('total_spent_usd').eq('id', id).single();
    if (user && (user.total_spent_usd || 0) < 500) {
      data.total_spent_usd = 500;
    }
  } else if (data.loyalty_tier === 'silver') {
    const { data: user } = await supabase.from('users').select('total_spent_usd').eq('id', id).single();
    if (user && (user.total_spent_usd || 0) < 100) {
      data.total_spent_usd = 100;
    }
  }
  
  const { error } = await supabase.from('users').update(data).eq('id', id);
  if (error) {
    console.error('Error updating user:', error);
    throw new Error(error.message);
  }

  revalidatePath('/admin/users');
}

export async function toggleBlockUser(id: string, isBlocked: boolean) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'users')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('users').update({ is_blocked: isBlocked }).eq('id', id);
  if (error) throw error;

  revalidatePath('/admin/users');
}
