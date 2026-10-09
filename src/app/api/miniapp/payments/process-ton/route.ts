import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import { verifyCryptoPayment, type PaymentToken } from '@/lib/payments/crypto-verify';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const BOT_INTERNAL_KEY = process.env.BOT_INTERNAL_KEY;

/**
 * Process verified TON payment by calling the edge function.
 * The transaction is re-verified server-side and the USD amount is DERIVED
 * from the chain — any amountUsd/amountTon/tonPrice sent by the client is
 * ignored. This closes the fake-payment vector where a caller supplied an
 * arbitrary amountUsd with any txHash. `token` selects the asset validated
 * on-chain (gram = native, usdt = jetton).
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAppAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { txHash, token } = await req.json();

    if (!txHash || typeof txHash !== 'string') {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const payToken: PaymentToken = token === 'usdt' ? 'usdt' : 'gram';

    // Verify on-chain and derive amount server-side.
    const verified = await verifyCryptoPayment(txHash, 'ton', payToken);
    if (!verified.found) {
      return NextResponse.json({
        error: 'Payment could not be verified on-chain',
      }, { status: 400 });
    }

    if (!SUPABASE_URL || !BOT_INTERNAL_KEY) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    // Call edge function with ONLY server-derived values.
    const edgeResponse = await fetch(
      `${SUPABASE_URL}/functions/v1/process_ton_payment`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${BOT_INTERNAL_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          userUuid: auth.user.id,
          userId: auth.user.telegram_id ?? 0,
          txHash,
          amountUsd: verified.amountUsd,
          amountTon: verified.amount,
          tonPrice: verified.price,
          token: payToken // recorded when the edge fn supports it (ignored otherwise)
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