import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: fxRates, error } = await supabase
    .from('fx_rates')
    .select('*');

  if (error) {
    console.error('Database error fetching FX rates:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ratesMap: Record<string, number> = { 'USD': 1 };
  fxRates?.forEach(row => {
    ratesMap[row.target_currency] = row.rate;
  });

  return NextResponse.json(ratesMap);
}
