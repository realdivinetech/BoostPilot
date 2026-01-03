import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUser } from '@/lib/supabase/user';

export async function GET(req: NextRequest) {
  const telegramUser = getTelegramUser(req);
  if (!telegramUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  
  // Ensure user exists (for tracking/consistency)
  await getOrCreateUser(supabase, telegramUser);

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
