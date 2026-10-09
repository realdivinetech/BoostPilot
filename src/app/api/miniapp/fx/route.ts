import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';


export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const auth = await requireAppAuth(req);
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const adminSupabase = createAdminClient();
  

  const { data: fxRates, error } = await adminSupabase
    .from('fx_rates')
    .select('target_currency, rate, spread_pct');

  if (error) {
    console.error('Database error fetching FX rates:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rates = [
    { target_currency: 'USD', rate: 1, spread_pct: 0 }
  ];
  
  fxRates?.forEach(row => {
    if (row.target_currency !== 'USD') {
      rates.push({
        target_currency: row.target_currency,
        rate: row.rate,
        spread_pct: row.spread_pct || 0
      });
    }
  });

  return NextResponse.json(rates, {
    headers: {
      'Cache-Control': 'no-store, max-age=0, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
    }
  });
}
