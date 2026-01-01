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
      'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR', 'GHS', 'KES', 'ZAR'
    ];

    // Using exchangerate-api.com which is generally reliable for free tier
    try {
      const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      const data = await res.json();

      if (data && data.rates) {
        // Fetch existing rates to preserve manual spread_pct
        const { data: existingRates } = await supabase.from('fx_rates').select('target_currency, spread_pct');
        const spreadMap = new Map(existingRates?.map(r => [r.target_currency, r.spread_pct]) || []);

        const upserts = targetCurrencies.map(target => {
          const rate = data.rates[target];
          if (!rate) return null;
          return {
            base_currency: 'USD',
            target_currency: target,
            rate: rate,
            spread_pct: spreadMap.get(target) ?? 0,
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
    } catch (fetchError: any) {
      console.error('Failed to fetch from external FX API:', fetchError);
      return { success: false, error: `External API error: ${fetchError.message}` };
    }

    revalidatePath('/admin/fx');
    return { success: true };
  } catch (error: any) {
    console.error('FX Refresh Error:', error);
    return { success: false, error: error.message || 'Failed to refresh FX rates' };
  }
}

export async function updateFXRate(targetCurrency: string, rate: number, spreadPct: number) {
  try {
    const { user, role } = await getAdminContext();
    if (!user || !canAccess(role, 'fx')) {
      return { success: false, error: 'Unauthorized' };
    }

    const supabase = createClient();
    const { error } = await supabase
      .from('fx_rates')
      .update({ 
        rate, 
        spread_pct: spreadPct,
        source: 'manual',
        updated_at: new Date().toISOString()
      })
      .eq('target_currency', targetCurrency);

    if (error) throw error;

    revalidatePath('/admin/fx');
    return { success: true };
  } catch (error: any) {
    console.error('FX Update Error:', error);
    return { success: false, error: error.message || 'Failed to update FX rate' };
  }
}
