'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function updateUser(id: string, data: any) {
  const { user: adminUser, role } = await getAdminContext();
  if (!canAccess(role, 'users')) {
    console.error(`[AdminAction] Unauthorized access attempt to updateUser by ${adminUser?.email || 'unknown'}`);
    throw new Error('Unauthorized');
  }

  // Restrict sensitive updates to owner/admin
  const isElevatedAdmin = role === 'owner' || role === 'admin';
  
  const supabase = createClient();
  
  try {
    if (data.loyalty_tier) {
      const { data: existingUser, error: fetchErr } = await supabase.from('users').select('loyalty_tier').eq('id', id).single();
      if (fetchErr) {
        console.error(`[AdminAction] Error fetching existing user ${id}:`, fetchErr);
        throw new Error('User not found');
      }

      if (existingUser && existingUser.loyalty_tier !== data.loyalty_tier && !isElevatedAdmin) {
        console.warn(`[AdminAction] Admin ${adminUser?.email} attempted unauthorized tier change for user ${id}`);
        throw new Error('Only owners and admins can change loyalty tiers');
      }
    }

    // If upgrading to Gold (Premium), ensure total_spent_usd is high enough
    // so the auto-tier trigger doesn't revert it.
    if (data.loyalty_tier === 'gold') {
      const { data: user, error: userError } = await supabase.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
      if (userError) {
        console.error('[AdminAction] Error fetching user for tier upgrade:', userError);
        throw new Error('User not found');
      }

      if (user && (user.total_spent_usd || 0) < 500) {
        data.total_spent_usd = 500;
        // Base Storage is USD, so spent_balance should also be 500
        if ((user.spent_balance || 0) < 500) {
          data.spent_balance = 500;
        }
      }
    } else if (data.loyalty_tier === 'silver') {
      const { data: user, error: userError } = await supabase.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
      if (userError) {
        console.error('[AdminAction] Error fetching user for tier upgrade:', userError);
        throw new Error('User not found');
      }

      if (user && (user.total_spent_usd || 0) < 100) {
        data.total_spent_usd = 100;
        if ((user.spent_balance || 0) < 100) {
          data.spent_balance = 100;
        }
      }
    }
    
    const { error } = await supabase.from('users').update(data).eq('id', id);
    if (error) {
      console.error(`[AdminAction] Error updating user ${id}:`, error);
      throw new Error(error.message);
    }

    console.log(`[AdminAction] User ${id} updated by ${adminUser?.email}:`, data);
    revalidatePath('/admin/users');
  } catch (error: any) {
    console.error(`[AdminAction] updateUser failed:`, error);
    throw error;
  }
}

export async function toggleBlockUser(id: string, isBlocked: boolean) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'users')) throw new Error('Unauthorized');

  const supabase = createClient();
  const { error } = await supabase.from('users').update({ is_blocked: isBlocked }).eq('id', id);
  if (error) throw error;

  revalidatePath('/admin/users');
}
