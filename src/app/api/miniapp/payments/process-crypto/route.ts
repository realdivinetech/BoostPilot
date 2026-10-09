import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import { verifyCryptoPayment, type CryptoNetwork } from '@/lib/payments/crypto-verify';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const BOT_INTERNAL_KEY = process.env.BOT_INTERNAL_KEY;

/**
 * Unified endpoint for processing verified payments from any network
 * (TON, Ethereum, Polygon, BSC, Solana).
 *
 * The transaction is re-verified server-side and amountUsd is DERIVED from
 * the chain; client-supplied amountUsd/amount/price/from/to are ignored. This
 * closes the fake-payment vector where a caller supplied an arbitrary amount
 * with any txHash.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAppAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const {
      txHash,
      network,
    } = await req.json();

    // Validate required fields
    if (!txHash || typeof txHash !== 'string' || !network) {
      return NextResponse.json({
        error: 'Missing required fields: txHash, network'
      }, { status: 400 });
    }

    // Validate network
    const validNetworks: CryptoNetwork[] = ['ton', 'ethereum', 'polygon', 'bsc', 'solana'];
    if (!validNetworks.includes(network)) {
      return NextResponse.json({
        error: `Unsupported network: ${network}`
      }, { status: 400 });
    }

    // Verify on-chain and derive amount server-side.
    const verified = await verifyCryptoPayment(txHash, network);
    if (!verified.found) {
      return NextResponse.json({
        error: 'Payment could not be verified on-chain'
      }, { status: 400 });
    }

    if (!SUPABASE_URL || !BOT_INTERNAL_KEY) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    // Route to appropriate edge function with ONLY server-derived values.
    const edgeFunctionName = network === 'ton'
      ? 'process_ton_payment'
      : 'process_crypto_payment';

    console.log(`Processing ${network} payment: ${txHash} for $${verified.amountUsd}`);

    const edgeResponse = await fetch(
      `${SUPABASE_URL}/functions/v1/${edgeFunctionName}`,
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
          amount: verified.amount,
          price: verified.price,
          network,
          from: verified.from,
          to: verified.to
        })
      }
    );

    const result = await edgeResponse.json();

    if (!edgeResponse.ok) {
      console.error(`Edge function error (${network}):`, result);
      return NextResponse.json(result, { status: edgeResponse.status });
    }

    console.log(`Payment processed successfully: ${network} - ${txHash}`);

    return NextResponse.json({
      success: true,
      ...result
    });

  } catch (error: any) {
    console.error('Process Crypto Payment Error:', error);
    return NextResponse.json({
      error: error.message || 'Internal server error'
    }, { status: 500 });
  }
}