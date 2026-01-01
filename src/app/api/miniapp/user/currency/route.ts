import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const user = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { currency } = await req.json();
    if (!currency) {
      return NextResponse.json({ error: 'Missing currency' }, { status: 400 });
    }

    const supabase = createAdminClient();
    
    // Validate currency against allowed list
    const allowedCurrencies = [
      'USD', 'EUR', 'GBP', 'INR', 'PKR', 'BDT', 'RUB', 'TRY', 'NGN', 'EGP', 'MYR', 'IDR', 'GHS', 'KES', 'ZAR'
    ];
    
    if (!allowedCurrencies.includes(currency)) {
      return NextResponse.json({ error: 'Invalid currency' }, { status: 400 });
    }

    const { error } = await supabase
      .from('users')
      .update({ currency })
      .eq('telegram_id', user.id);

    if (error) throw error;

    return NextResponse.json({ success: true, currency });
  } catch (error: any) {
    console.error('Failed to update currency:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
