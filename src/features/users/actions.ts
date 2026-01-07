'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { getAdminContext, canAccess } from '@/lib/auth';

export async function updateUser(id: string, data: any) {
  let adminUser, role;
  try {
    const context = await getAdminContext();
    adminUser = context.user;
    role = context.role;
    console.log(`[AdminAction] Admin context:`, { email: context.email, role });
  } catch (e) {
    console.error(`[AdminAction] Failed to get admin context:`, e);
    throw new Error('Authentication failed');
  }

  if (!canAccess(role, 'users')) {
    console.error(`[AdminAction] Unauthorized access attempt to updateUser by ${adminUser?.email || 'unknown'}`);
    throw new Error('Unauthorized');
  }

  // Restrict sensitive updates to owner/admin
  const isElevatedAdmin = role === 'owner' || role === 'admin';
  
  const supabase = createClient();
  
  try {
    console.log(`[AdminAction] Starting updateUser for ${id}`, data);
    const { data: existingUser, error: fetchErr } = await supabase.from('users').select('balance, loyalty_tier').eq('id', id).single();
    if (fetchErr) {
      console.error(`[AdminAction] Error fetching existing user ${id}:`, fetchErr);
      throw new Error('User not found');
    }
    console.log(`[AdminAction] Existing user data:`, existingUser);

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
    console.log(`[AdminAction] Balance change: ${oldBalance} -> ${newBalance} (diff: ${balanceDiff})`);

    // Filter only valid database fields for update
    const VALID_USER_FIELDS = ['balance', 'loyalty_tier', 'currency', 'is_blocked', 'total_spent_usd', 'spent_balance'];
    const sanitizedData: any = {};
    VALID_USER_FIELDS.forEach(field => {
      if (field in data) sanitizedData[field] = data[field];
    });
    console.log(`[AdminAction] Sanitized data for update:`, sanitizedData);

    if (Math.abs(balanceDiff) > 0.001) {
      console.log(`[AdminAction] Logging transaction for balance adjustment`);
      // Log as a transaction
      const { error: txError } = await supabase.from('transactions').insert({
        user_id: id,
        type: 'adjustment',
        amount: Math.abs(balanceDiff),
        currency: 'USD',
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
    // so the auto-tier trigger doesn't revert it.
    if (sanitizedData.loyalty_tier === 'gold') {
      const { data: user, error: userError } = await supabase.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
      if (userError) {
        console.error('[AdminAction] Error fetching user for tier upgrade:', userError);
        throw new Error('User not found');
      }

      if (user && (user.total_spent_usd || 0) < 500) {
        sanitizedData.total_spent_usd = 500;
        // Base Storage is USD, so spent_balance should also be 500
        if ((user.spent_balance || 0) < 500) {
          sanitizedData.spent_balance = 500;
        }
      }
    } else if (sanitizedData.loyalty_tier === 'silver') {
      const { data: user, error: userError } = await supabase.from('users').select('total_spent_usd, spent_balance').eq('id', id).single();
      if (userError) {
        console.error('[AdminAction] Error fetching user for tier upgrade:', userError);
        throw new Error('User not found');
      }

      if (user && (user.total_spent_usd || 0) < 100) {
        sanitizedData.total_spent_usd = 100;
        if ((user.spent_balance || 0) < 100) {
          sanitizedData.spent_balance = 100;
        }
      }
    }
    
    const { error } = await supabase.from('users').update(sanitizedData).eq('id', id);
    if (error) {
      console.error(`[AdminAction] Error updating user ${id}:`, error);
      throw new Error(error.message);
    }

    console.log(`[AdminAction] User ${id} updated by ${adminUser?.email}:`, sanitizedData);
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
