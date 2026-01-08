'use server';

import { createClient } from '@/lib/supabase/server';
import { getAdminContext, canAccess } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

export async function updateGatewaysConfig(config: any) {
  const supabase = createClient();
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'gateways')) {
    throw new Error('Unauthorized');
  }

  const { error } = await supabase
    .from('settings')
    .upsert({ 
      key: 'gateways', 
      value: config,
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });

  if (error) {
    console.error('Update Gateways Error:', error);
    throw new Error(error.message);
  }

  revalidatePath('/admin/gateways');
  revalidatePath('/api/miniapp/payments/gateways');
  return { success: true };
}

export async function updateReferralConfig(config: any) {
  const supabase = createClient();
  const { user, role } = await getAdminContext();

  if (!user || !canAccess(role, 'fx')) { // Using 'fx' permission for referral config as well
    throw new Error('Unauthorized');
  }

  const { error } = await supabase
    .from('settings')
    .upsert({ 
      key: 'referral_config', 
      value: config,
      description: 'Global referral program configuration'
    }, { onConflict: 'key' });

  if (error) {
    console.error('Update Referral Config Error:', error);
    throw new Error(error.message);
  }

  revalidatePath('/admin/referrals');
  revalidatePath('/api/miniapp/user/referrals');
  return { success: true };
}
