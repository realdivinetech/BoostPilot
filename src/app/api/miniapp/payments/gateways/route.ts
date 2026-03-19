import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { createAdminClient } = await import('@/lib/supabase/admin');
    const adminSupabase = createAdminClient();
    const { data: settings, error } = await adminSupabase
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
        markup_pct: config.markup_pct || 0,
        description: config.description || 'Secure crypto payments',
        allowed_currencies: config.allowed_currencies || [
          'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'NGN', 'KES', 'GHS', 'UGX', 'TZS', 'CHF', 'JPY', 'CNY', 'INR', 'MXN', 'BRL', 'SGD', 'HKD', 'ZAR', 'PKR', 'BDT', 'RUB', 'TRY', 'EGP', 'MYR', 'IDR'
        ],
      }));

    return NextResponse.json(gateways, {
      headers: {
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      }
    });
  } catch (error: any) {
    console.error('Fetch Gateways Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
