import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';
import { discoverTonPayment, verifyTonPayment } from '@/lib/payments/crypto-verify';

export const dynamic = 'force-dynamic';

const TON_WALLET_ADDRESS = process.env.TON_WALLET_ADDRESS;

/**
 * Convert TON amount to USD using Coingecko or similar service
 */
async function getTonPrice(): Promise<number> {
  try {
    const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd');
    const data = await response.json();
    return data['the-open-network']?.usd || 5; // Default to $5 if fetch fails
  } catch (error) {
    console.error('Price fetch error:', error);
    return 5; // Fallback price
  }
}

/**
 * Verify a TON payment.
 *
 * TonConnect wallets return a message BOC (not a tx hash), so the client sends
 * { txHash, sender, amountTon } and we resolve the real on-chain transaction:
 * - txHash is a 64-hex tx hash -> direct TonAPI lookup
 * - otherwise (a BOC) -> scan our wallet's recent incoming transactions and
 *   match on destination/sender/amount/freshness
 */
export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { txHash, sender, amountTon } = await req.json();

    if (!txHash || typeof txHash !== 'string') {
      return NextResponse.json({ error: 'Invalid transaction hash' }, { status: 400 });
    }

    if (!TON_WALLET_ADDRESS) {
      console.error('TON wallet configuration missing');
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    let payment = null;
    if (/^[0-9a-f]{64}$/i.test(txHash)) {
      payment = await verifyTonPayment(txHash);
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
        amountTon: typeof amountTon === 'number' ? amountTon : undefined,
      });
    }

    if (!payment) {
      return NextResponse.json({
        verified: false,
        message: 'Transaction not found or not sent to our wallet'
      }, { status: 400 });
    }

    const tonPrice = await getTonPrice();
    const amountUsd = payment.amount * tonPrice;

    return NextResponse.json({
      verified: true,
      txHash: payment.hash,
      amount: payment.amount,
      amountUsd,
      tonPrice,
      source: payment.from,
      destination: payment.to
    });

  } catch (error: any) {
    console.error('Verify TON Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
