'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function updateUser(id: string, data: any) {
  const { role } = await getAdminContext();
  if (!canAccess(role, 'users')) throw new Error('Unauthorized');

  // Restrict sensitive updates to owner/admin
  const isElevatedAdmin = role === 'owner' || role === 'admin';
  
  const supabase = createClient();
  
  if (data.loyalty_tier) {
    const { data: existingUser } = await supabase.from('users').select('loyalty_tier').eq('id', id).single();
    if (existingUser && existingUser.loyalty_tier !== data.loyalty_tier && !isElevatedAdmin) {
      throw new Error('Only owners and admins can change loyalty tiers');
    }
  }

  // If upgrading to Gold (Premium), ensure total_spent_usd is high enough
  // so the auto-tier trigger doesn't revert it.
  if (data.loyalty_tier === 'gold') {
    const { data: user, error: userError } = await supabase.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
    if (userError) {
      console.error('Error fetching user for tier upgrade:', userError);
      throw new Error('User not found');
    }

    if (user && (user.total_spent_usd || 0) < 500) {
      data.total_spent_usd = 500;
      // Also update spent_balance to NGN equivalent of 500 USD to keep consistency
      const { data: fx, error: fxError } = await supabase.from('fx_rates').select('rate').eq('target_currency', 'NGN').single();
      if (fxError) {
        console.warn('FX rate not found for NGN normalization, using default 1500');
      }
      const rate = fx?.rate || 1500;
      const targetNGN = 500 * rate;
      if ((user.spent_balance || 0) < targetNGN) {
        data.spent_balance = targetNGN;
      }
    }
  } else if (data.loyalty_tier === 'silver') {
    const { data: user, error: userError } = await supabase.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
    if (userError) {
      console.error('Error fetching user for tier upgrade:', userError);
      throw new Error('User not found');
    }

    if (user && (user.total_spent_usd || 0) < 100) {
      data.total_spent_usd = 100;
      const { data: fx, error: fxError } = await supabase.from('fx_rates').select('rate').eq('target_currency', 'NGN').single();
      if (fxError) {
        console.warn('FX rate not found for NGN normalization, using default 1500');
      }
      const rate = fx?.rate || 1500;
      const targetNGN = 100 * rate;
      if ((user.spent_balance || 0) < targetNGN) {
        data.spent_balance = targetNGN;
      }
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
