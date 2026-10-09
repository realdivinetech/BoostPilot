import { NextRequest, NextResponse } from 'next/server';
import { requireAppAuth } from '@/lib/app-auth';
import { getJettonWalletAddress, tonAddressToRaw } from '@/lib/payments/crypto-verify';
import { JETTON_TRANSFER_GAS_NANO, TON_USDT_MASTER_DEFAULT, USDT_DECIMALS } from '@/lib/ton/config';

export const dynamic = 'force-dynamic';

const TON_USDT_MASTER = process.env.TON_USDT_MASTER_ADDRESS || TON_USDT_MASTER_DEFAULT;

/**
 * Prepare an outgoing USDT transfer for the connected wallet: resolve the
 * payer's USDT jetton-wallet contract (the actual message destination) and
 * return the gas/decimals needed to build the send. The master address stays
 * server-side — the client never needs to know it.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAppAuth(req);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { sender, token } = await req.json();

    if (!sender || typeof sender !== 'string') {
      return NextResponse.json({ error: 'Sender address is required' }, { status: 400 });
    }
    if (token !== 'usdt') {
      return NextResponse.json({ error: 'Unsupported token' }, { status: 400 });
    }

    let senderRaw: string;
    try {
      senderRaw = tonAddressToRaw(sender);
    } catch {
      return NextResponse.json({ error: 'Invalid sender address' }, { status: 400 });
    }

    const jettonWallet = await getJettonWalletAddress(TON_USDT_MASTER, senderRaw);
    if (!jettonWallet) {
      return NextResponse.json({ error: 'Could not resolve USDT wallet for sender' }, { status: 502 });
    }

    return NextResponse.json({
      token: 'usdt',
      decimals: USDT_DECIMALS,
      jettonWallet,
      gasNano: JETTON_TRANSFER_GAS_NANO,
    });
  } catch (error: any) {
    console.error('TON prepare error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
