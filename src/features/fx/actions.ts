'use server'

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminContext, canAccess } from '@/lib/auth';
import { revalidatePath } from 'next/cache';

export async function refreshFXRates(isCron = false) {
  try {
    if (!isCron) {
      const { user, role } = await getAdminContext();
      if (!user || !canAccess(role, 'fx')) {
        return { success: false, error: 'Unauthorized' };
      }
    }
    
    // Always use admin client for FX refresh to avoid RLS recursion issues
    const supabase = createAdminClient();
    
    // List of currencies requested by user
    const targetCurrencies = [
      'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR', 'GHS', 'KES', 'ZAR'
    ];

    // Primary: exchangerate-api.com, Fallback: open.er-api.com
    let data;
    let fetchError;

    try {
      const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD', { next: { revalidate: 0 } });
      if (!res.ok) throw new Error(`Primary API returned ${res.status}`);
      data = await res.json();
    } catch (err: any) {
      console.warn('Primary FX API failed, trying fallback:', err.message);
      try {
        const res = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 0 } });
        if (!res.ok) throw new Error(`Fallback API returned ${res.status}`);
        data = await res.json();
      } catch (fallbackErr: any) {
        fetchError = fallbackErr;
        console.error('All FX APIs failed:', fallbackErr);
      }
    }

    if (data && data.rates) {
      // Fetch existing rates to preserve manual spread_pct and check is_manual
      const { data: existingRates, error: dbError } = await supabase
        .from('fx_rates')
        .select('target_currency, spread_pct, is_manual');
      
      if (dbError) throw dbError;
      
      const existingMap = new Map(existingRates?.map(r => [r.target_currency, r]) || []);

      const upserts = targetCurrencies.map(target => {
        const existing = existingMap.get(target);
        if (existing?.is_manual) return null; // Skip manual rates

        const rate = data.rates[target];
        if (!rate) return null;
        return {
          base_currency: 'USD',
          target_currency: target,
          rate: rate,
          spread_pct: existing?.spread_pct ?? 0,
          source: data.provider || 'exchange-api',
          is_manual: false,
          updated_at: new Date().toISOString(),
        };
      }).filter(Boolean);

      if (upserts.length > 0) {
        const { error } = await supabase
          .from('fx_rates')
          .upsert(upserts as any[], { onConflict: 'target_currency' });
        
        if (error) throw error;
      }

      // Update last auto-refresh timestamp
      await supabase
        .from('settings')
        .upsert({ 
          key: 'last_fx_auto_refresh', 
          value: JSON.stringify(new Date().toISOString()) 
        });
    } else if (fetchError) {
      return { success: false, error: `External API error: ${fetchError.message}` };
    } else {
      return { success: false, error: 'Could not fetch exchange rates from any source' };
    }

    revalidatePath('/admin/fx');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('FX Refresh Error:', error);
    return { success: false, error: error.message || 'Failed to refresh FX rates' };
  }
}

export async function getLastFXAutoRefresh() {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', 'last_fx_auto_refresh')
      .maybeSingle();
    
    if (error || !data) return null;
    return JSON.parse(data.value);
  } catch {
    return null;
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
        is_manual: true,
        updated_at: new Date().toISOString()
      })
      .eq('target_currency', targetCurrency);

    if (error) throw error;

    revalidatePath('/admin/fx');
    revalidatePath('/api/miniapp/init');
    return { success: true };
  } catch (error: any) {
    console.error('FX Update Error:', error);
    return { success: false, error: error.message || 'Failed to update FX rate' };
  }
}
