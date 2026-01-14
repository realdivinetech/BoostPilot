'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function updateUser(id: string, data: any) {
  try {
    const { user: adminUser, role } = await getAdminContext();
    if (!canAccess(role, 'users')) {
      console.error(`[AdminAction] Unauthorized access attempt to updateUser by ${adminUser?.email || 'unknown'}`);
      throw new Error('Unauthorized');
    }

    // Restrict sensitive updates to owner/admin
    const isElevatedAdmin = role === 'owner' || role === 'admin';
    
    const admin = createAdminClient();
    
    console.log(`[AdminAction] Starting updateUser for ${id}`, data);
    const { data: existingUser, error: fetchErr } = await admin.from('users').select('balance, loyalty_tier, currency').eq('id', id).single();
    if (fetchErr) {
      console.error(`[AdminAction] Error fetching existing user ${id}:`, fetchErr);
      throw new Error('User not found');
    }

    if (data.loyalty_tier) {
      if (existingUser && existingUser.loyalty_tier !== data.loyalty_tier && !isElevatedAdmin) {
        console.warn(`[AdminAction] Admin ${adminUser?.email} attempted unauthorized tier change for user ${id}`);
        throw new Error('Only owners and admins can change loyalty tiers');
      }
    }

    // Handle Balance Change Logging
    const oldBalance = existingUser?.balance || 0;
    const newBalance = data.balance !== undefined ? data.balance : oldBalance;
    const balanceDiff = newBalance - oldBalance;

    // Filter only valid database fields for update
    const VALID_USER_FIELDS = ['balance', 'loyalty_tier', 'currency', 'is_blocked', 'total_spent_usd', 'spent_balance'];
    const sanitizedData: any = {};
    VALID_USER_FIELDS.forEach(field => {
      if (field in data) sanitizedData[field] = data[field];
    });

    if (Math.abs(balanceDiff) > 0.001) {
      // Log as a transaction
      const { error: txError } = await admin.from('transactions').insert({
        user_id: id,
        type: 'adjustment',
        amount: balanceDiff,
        currency: (sanitizedData.currency || existingUser?.currency || 'USD'),
        status: 'success',
        reference: `ADMIN-ADJ-${Date.now()}`,
        metadata: {
          admin_email: adminUser?.email,
          reason: balanceDiff > 0 ? 'Manual Balance Credit' : 'Manual Balance Deduction',
          old_balance: oldBalance,
          new_balance: newBalance,
          adjustment_type: balanceDiff > 0 ? 'credit' : 'debit'
        }
      });
      if (txError) console.error('[AdminAction] Error logging balance adjustment:', txError);
    }

    // If upgrading to Gold (Premium), ensure total_spent_usd is high enough
    if (sanitizedData.loyalty_tier === 'gold') {
      const { data: user, error: userError } = await admin.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
      if (!userError && user) {
        if ((user.total_spent_usd || 0) < 500) sanitizedData.total_spent_usd = 500;
        if ((user.spent_balance || 0) < 500) sanitizedData.spent_balance = 500;
      }
    } else if (sanitizedData.loyalty_tier === 'silver') {
      const { data: user, error: userError } = await admin.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
      if (!userError && user) {
        if ((user.total_spent_usd || 0) < 100) sanitizedData.total_spent_usd = 100;
        if ((user.spent_balance || 0) < 100) sanitizedData.spent_balance = 100;
      }
    }
    
    const { error } = await admin.from('users').update(sanitizedData).eq('id', id);
    if (error) {
      console.error(`[AdminAction] Error updating user ${id}:`, error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/users');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error(`[AdminAction] updateUser failed:`, error);
    throw error;
  }
}

export async function toggleBlockUser(id: string, isBlocked: boolean) {
  try {
    const { role } = await getAdminContext();
    if (!canAccess(role, 'users')) throw new Error('Unauthorized');

    const admin = createAdminClient();
    const { error } = await admin.from('users').update({ is_blocked: isBlocked }).eq('id', id);
    if (error) {
      console.error('[AdminAction] Error toggling block status:', error);
      throw new Error(error.message);
    }

    revalidatePath('/admin/users');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('[AdminAction] toggleBlockUser failed:', error);
    throw error;
  }
}
