import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import {
  discoverTonPayment,
  getTokenPriceUsd,
  verifyTonPayment,
  type PaymentToken,
} from '@/lib/payments/crypto-verify';

export const dynamic = 'force-dynamic';

const TON_WALLET_ADDRESS = process.env.TON_WALLET_ADDRESS;

/**
 * Verify a TON payment (native Gram or USDT, selected via `token`).
 *
 * TonConnect wallets return a message BOC (not a tx hash), so the client sends
 * { txHash, sender, amount, token } and we resolve the real on-chain transaction:
 * - txHash is a 64-hex tx hash -> direct TonAPI lookup
 * - otherwise (a BOC) -> scan recent incoming transfers and match on
 *   destination/sender/amount/freshness
 *
 * amountUsd derives from the on-chain amount and the token's live price.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAppAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { txHash, sender, amount, amountTon, token } = await req.json();

    if (!txHash || typeof txHash !== 'string') {
      return NextResponse.json({ error: 'Invalid transaction hash' }, { status: 400 });
    }

    const payToken: PaymentToken = token === 'usdt' ? 'usdt' : 'gram';
    // `amountTon` kept as a back-compat alias for older clients.
    const amountToken = typeof amount === 'number' ? amount : amountTon;

    if (!TON_WALLET_ADDRESS) {
      console.error('TON wallet configuration missing');
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    if (payToken === 'usdt' && typeof amountToken !== 'number') {
      return NextResponse.json({
        verified: false,
        message: 'Amount is required for USDT payment discovery'
      }, { status: 400 });
    }

    let payment = null;
    if (/^[0-9a-f]{64}$/i.test(txHash)) {
      payment = await verifyTonPayment(txHash, payToken);
    } else {
      // BOC path: never discover without knowing the payer — otherwise any
      // recent incoming tx could be claimed by a different caller.
      if (!sender || typeof sender !== 'string') {
        return NextResponse.json({
          verified: false,
          message: 'Sender address is required for payment discovery'
        }, { status: 400 });
      }
      payment = await discoverTonPayment({
        sender,
        amount: typeof amountToken === 'number' ? amountToken : undefined,
        token: payToken,
      });
    }

    if (!payment) {
      return NextResponse.json({
        verified: false,
        message: 'Transaction not found or not sent to our wallet'
      }, { status: 400 });
    }

    const tokenPrice = await getTokenPriceUsd(payToken);
    const amountUsd = payment.amount * tokenPrice;

    return NextResponse.json({
      verified: true,
      txHash: payment.hash,
      amount: payment.amount,
      amountUsd,
      tonPrice: tokenPrice, // back-compat: rate used for amountUsd
      token: payToken,
      source: payment.from,
      destination: payment.to
    });

  } catch (error: any) {
    console.error('Verify TON Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
