import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const BOT_INTERNAL_KEY = process.env.BOT_INTERNAL_KEY;

/**
 * Process verified TON payment by calling the edge function
 * This endpoint is called after transaction verification completes
 */
export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { txHash, amountUsd, amountTon, tonPrice } = await req.json();

    if (!txHash || !amountUsd) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Call edge function to process payment
    const edgeResponse = await fetch(
      `${SUPABASE_URL}/functions/v1/process_ton_payment`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${BOT_INTERNAL_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          userId: tgUser.id,
          txHash,
          amountUsd,
          amountTon,
          tonPrice
        })
      }
    );

    const result = await edgeResponse.json();

    if (!edgeResponse.ok) {
      return NextResponse.json(result, { status: edgeResponse.status });
    }

    return NextResponse.json({
      success: true,
      ...result
    });

  } catch (error: any) {
    console.error('Process TON Payment Error:', error);
    return NextResponse.json({ 
      error: error.message || 'Internal server error' 
    }, { status: 500 });
  }
}
