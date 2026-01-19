import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const SOL_WALLET_ADDRESS = process.env.SOL_WALLET_ADDRESS;

/**
 * Verify a Solana transaction
 * Checks if payment was sent to our wallet and is finalized
 */
async function verifySolanaTransaction(txHash: string): Promise<any | null> {
  try {
    const response = await fetch(SOLANA_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSignatureStatus',
        params: [txHash, { searchTransactionHistory: true }]
      })
    });

    const data = await response.json();

    if (data.result?.value?.confirmationStatus !== 'finalized') {
      return null;
    }

    // Get transaction details
    const txResponse = await fetch(SOLANA_RPC_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTransaction',
        params: [txHash, 'jsonParsed']
      })
    });

    const txData = await txResponse.json();
    const tx = txData.result;

    if (!tx || !tx.transaction.message.accountKeys) {
      return null;
    }

    const transaction = tx.transaction;

    // Verify recipient and extract native SOL transfer amount
    // Look for System.transfer instruction to our wallet
    let transferAmount = 0;
    const instructions = transaction.message.instructions;

    for (const instruction of instructions) {
      // Check if it's a System.transfer instruction (native SOL transfer)
      if (instruction.program === 'system' && instruction.parsed?.type === 'transfer') {
        const parsed = instruction.parsed;
        
        // Verify destination is our wallet
        if (parsed.info?.destination === SOL_WALLET_ADDRESS) {
          transferAmount += parsed.info?.lamports || 0;
        }
      }
    }

    if (transferAmount === 0) {
      return null; // No transfer to our wallet found
    }

    return {
      hash: txHash,
      amount: (transferAmount / 1e9).toString(), // Convert lamports to SOL
      from: transaction.message.accountKeys[0]?.pubkey, // First signer is sender
      to: SOL_WALLET_ADDRESS,
      status: 'ok'
    };
  } catch (error) {
    console.error('Solana transaction verification error:', error);
    return null;
  }
}

/**
 * Convert SOL amount to USD
 */
async function getSolPrice(): Promise<number> {
  try {
    const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd');
    const data = await response.json();
    return data.solana?.usd || 100; // Default to $100 if fetch fails
  } catch (error) {
    console.error('Price fetch error:', error);
    return 100;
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

    if (!SOL_WALLET_ADDRESS) {
      console.error('SOL wallet configuration missing');
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    // Verify transaction
    const txData = await verifySolanaTransaction(txHash);
    if (!txData) {
      return NextResponse.json({ 
        verified: false,
        message: 'Transaction not found or not finalized' 
      }, { status: 400 });
    }

    const amountSol = parseFloat(txData.amount);
    const solPrice = await getSolPrice();
    const amountUsd = amountSol * solPrice;

    return NextResponse.json({
      verified: true,
      txHash,
      amount: amountSol,
      amountUsd,
      solPrice,
      network: 'solana'
    });

  } catch (error: any) {
    console.error('Verify SOL Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
