import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const BOT_INTERNAL_KEY = process.env.BOT_INTERNAL_KEY;

/**
 * Unified endpoint for processing verified payments from any network
 * Supports: TON, Ethereum, Polygon, BSC, Solana
 */
export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { 
      txHash, 
      amountUsd, 
      amount,
      price,
      network,
      from,
      to
    } = await req.json();

    // Validate required fields
    if (!txHash || !amountUsd || !network) {
      return NextResponse.json({ 
        error: 'Missing required fields: txHash, amountUsd, network' 
      }, { status: 400 });
    }

    // Validate network
    const validNetworks = ['ton', 'ethereum', 'polygon', 'bsc', 'solana'];
    if (!validNetworks.includes(network)) {
      return NextResponse.json({ 
        error: `Unsupported network: ${network}` 
      }, { status: 400 });
    }

    // Validate amount is positive
    const amountNum = parseFloat(amountUsd.toString());
    if (isNaN(amountNum) || amountNum <= 0) {
      return NextResponse.json({ 
        error: 'Invalid amount' 
      }, { status: 400 });
    }

    // Route to appropriate edge function
    const edgeFunctionName = network === 'ton' 
      ? 'process_ton_payment'
      : 'process_crypto_payment';

    console.log(`Processing ${network} payment: ${txHash} for $${amountNum}`);

    const edgeResponse = await fetch(
      `${SUPABASE_URL}/functions/v1/${edgeFunctionName}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${BOT_INTERNAL_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          userId: tgUser.id,
          txHash,
          amountUsd: amountNum,
          amount: parseFloat(amount.toString()),
          price: parseFloat(price.toString()),
          network,
          from: from || '',
          to: to || ''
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
