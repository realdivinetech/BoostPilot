import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { getTelegramUser } from '@/features/miniapp/utils/auth';

export async function GET(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: settings, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', 'gateways')
      .single();

    if (error) throw error;

    const gatewaysConfig = settings?.value || {};
    const gateways = Object.entries(gatewaysConfig)
      .filter(([_, config]: [string, any]) => config.enabled)
      .map(([id, config]: [string, any]) => ({
        id,
        name: config.name || id.charAt(0).toUpperCase() + id.slice(1),
        enabled: config.enabled,
        description: config.description || 'Secure crypto payments',
      }));

    return NextResponse.json(gateways);
  } catch (error: any) {
    console.error('Fetch Gateways Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
