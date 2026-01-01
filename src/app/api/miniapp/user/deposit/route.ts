import { NextRequest, NextResponse } from 'next/server';
import { verifyTelegramInitData, sendTelegramMessage } from '@/lib/telegram';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  const initData = req.headers.get('x-telegram-init-data');
  if (!initData) {
    return NextResponse.json({ error: 'Missing initData' }, { status: 401 });
  }

  const tgUser = verifyTelegramInitData(initData, process.env.BOT_TOKEN!);
  if (!tgUser) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();
  
  // Get user's currency
  const { data: dbUser, error: userError } = await supabase
    .from('users')
    .select('currency')
    .eq('telegram_id', tgUser.id)
    .single();

  if (userError || !dbUser) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  const currency = dbUser.currency || 'USD';
  
  // Fetch exchange rate if not USD
  let rate = 1;
  let spreadPct = 0;
  if (currency !== 'USD') {
    const { data: fx } = await supabase
      .from('fx_rates')
      .select('rate, spread_pct')
      .eq('target_currency', currency)
      .single();
    if (fx) {
      rate = fx.rate;
      spreadPct = fx.spread_pct || 0;
    }
  }

  const amounts_usd = [10, 25, 50, 100];
  const keyboard = [];
  
  // Create rows of 2
  for (let i = 0; i < amounts_usd.length; i += 2) {
    const row = [];
    const amt1 = amounts_usd[i];
    const converted1 = Math.round(amt1 * rate * (1 + (spreadPct / 100)));
    row.push({ text: `${currency} ${converted1.toLocaleString()}`, callback_data: `pay_${amt1}` });
    
    if (i + 1 < amounts_usd.length) {
      const amt2 = amounts_usd[i + 1];
      const converted2 = Math.round(amt2 * rate * (1 + (spreadPct / 100)));
      row.push({ text: `${currency} ${converted2.toLocaleString()}`, callback_data: `pay_${amt2}` });
    }
    keyboard.push(row);
  }
  
  keyboard.push([{ text: "✏️ Custom Amount (USD)", callback_data: "pay_custom" }]);
  keyboard.push([{ text: "🔙 Back to Menu", callback_data: "menu_start" }]);

  const text = `💰 **Add Funds**\n\nSelect a deposit amount or enter a custom one. All deposits are processed securely via our supported gateways.`;

  const result = await sendTelegramMessage(tgUser.id, text, {
    reply_markup: {
      inline_keyboard: keyboard
    }
  });

  if (result && result.ok) {
    return NextResponse.json({ success: true });
  } else {
    return NextResponse.json({ error: 'Failed to send deposit prompt' }, { status: 500 });
  }
}
