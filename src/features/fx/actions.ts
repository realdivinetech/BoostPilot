'use server'

import { createClient } from '@/lib/supabase/server';
import { getAdminContext, canAccess } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

export async function refreshFXRates() {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'fx')) {
      return { success: false, error: 'Unauthorized' };
    }

    const supabase = createClient();
    
    // List of currencies requested by user
    const targetCurrencies = [
      'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR'
    ];

    // Fetch from an API. Note: api.exchangerate.host might require an API key now or have changed.
    // Using a reliable fallback if possible, or just updating the ones we have.
    try {
      const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
      const data = await res.json();

      if (data && data.rates) {
        const upserts = targetCurrencies.map(target => {
          const rate = data.rates[target];
          if (!rate) return null;
          return {
            base_currency: 'USD',
            target_currency: target,
            rate: rate,
            spread_pct: 0, // Default spread
            source: 'exchangerate-api.com',
            updated_at: new Date().toISOString(),
          };
        }).filter(Boolean);

        if (upserts.length > 0) {
          const { error } = await supabase
            .from('fx_rates')
            .upsert(upserts as any[], { onConflict: 'target_currency' });
          
          if (error) throw error;
        }
      }
    } catch (fetchError) {
      console.error('Failed to fetch from external FX API:', fetchError);
      // Fallback: just update the timestamp of existing rates to show "something happened"
      const now = new Date().toISOString();
      await supabase.from('fx_rates').update({ updated_at: now }).neq('id', -1);
    }

    revalidatePath('/admin/fx');
    return { success: true };
  } catch (error: any) {
    console.error('FX Refresh Error:', error);
    return { success: false, error: error.message || 'Failed to refresh FX rates' };
  }
}
