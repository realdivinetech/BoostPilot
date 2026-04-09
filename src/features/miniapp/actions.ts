'use server';

import { createClient } from '@/lib/supabase/server';

export async function getAvailableGateways() {
  try {
    const supabase = await createClient();
    
    const { data: gateways, error } = await supabase
      .from('gateway_status_view')
      .select('id, display_name, description, enabled, fee_percentage')
      .eq('enabled', true)
      .order('display_order');

    if (error) throw error;

    return {
      success: true,
      gateways: gateways || [],
    };
  } catch (error) {
    console.error('Error fetching available gateways:', error);
    return {
      success: false,
      gateways: [],
      error: error instanceof Error ? error.message : 'Failed to fetch gateways',
    };
  }
}
