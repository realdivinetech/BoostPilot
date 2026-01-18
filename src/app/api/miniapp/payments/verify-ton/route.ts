import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

const TONCENTER_API_KEY = process.env.TONCENTER_API_KEY;
const TONCENTER_API_URL = 'https://tonapi.io/v2';
const TON_WALLET_ADDRESS = process.env.TON_WALLET_ADDRESS;

interface TransactionData {
  hash: string;
  amount: string;
  source: string;
  destination: string;
  status: 'ok' | 'failed';
}

/**
 * Verify a TON transaction by querying Toncenter API
 * Checks if payment was sent to our wallet and is confirmed
 */
async function verifyTonTransaction(txHash: string): Promise<TransactionData | null> {
  try {
    // Query transaction details from Toncenter
    const response = await fetch(`${TONCENTER_API_URL}/transactions?hash=${txHash}`, {
      headers: {
        'Authorization': `Bearer ${TONCENTER_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.error('Toncenter API error:', response.status);
      return null;
    }

    const data = await response.json();
    const transaction = data.transactions?.[0];

    if (!transaction) {
      console.log('Transaction not found');
      return null;
    }

    // Verify it's sent to our wallet
    const outgoing = transaction.out_msgs?.[0];
    if (!outgoing || outgoing.destination?.address !== TON_WALLET_ADDRESS) {
      console.log('Transaction not sent to our wallet');
      return null;
    }

    // Check if transaction is finalized (not in mempool)
    if (transaction.in_msg?.source && transaction.block_ref?.seq_no) {
      return {
        hash: txHash,
        amount: outgoing.value || '0',
        source: outgoing.source?.address || '',
        destination: outgoing.destination?.address || '',
        status: 'ok'
      };
    }

    return null;
  } catch (error) {
    console.error('Transaction verification error:', error);
    return null;
  }
}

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

export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { txHash } = await req.json();

    if (!txHash || typeof txHash !== 'string') {
      return NextResponse.json({ error: 'Invalid transaction hash' }, { status: 400 });
    }

    if (!TONCENTER_API_KEY || !TON_WALLET_ADDRESS) {
      console.error('TON configuration missing');
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    // Verify transaction
    const txData = await verifyTonTransaction(txHash);
    if (!txData) {
      return NextResponse.json({ 
        verified: false,
        message: 'Transaction not found or not sent to our wallet' 
      }, { status: 400 });
    }

    // Convert nanotons to TON (1 TON = 1e9 nanotons)
    const amountTon = parseInt(txData.amount) / 1e9;
    const tonPrice = await getTonPrice();
    const amountUsd = amountTon * tonPrice;

    return NextResponse.json({
      verified: true,
      txHash,
      amount: amountTon,
      amountUsd,
      tonPrice,
      source: txData.source,
      destination: txData.destination
    });

  } catch (error: any) {
    console.error('Verify TON Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
