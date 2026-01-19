import { NextRequest, NextResponse } from 'next/server';
import { getTelegramUser } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

const ETH_WALLET_ADDRESS = process.env.ETH_WALLET_ADDRESS;
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY;
const POLYGON_WALLET_ADDRESS = process.env.POLYGON_WALLET_ADDRESS;
const POLYGONSCAN_API_KEY = process.env.POLYGONSCAN_API_KEY;
const BSC_WALLET_ADDRESS = process.env.BSC_WALLET_ADDRESS;
const BSCSCAN_API_KEY = process.env.BSCSCAN_API_KEY;

interface ChainConfig {
  explorer: string;
  apiKey: string;
  wallet: string;
  name: string;
}

const chainConfigs: Record<string, ChainConfig> = {
  ethereum: {
    explorer: 'https://api.etherscan.io/api',
    apiKey: ETHERSCAN_API_KEY || '',
    wallet: ETH_WALLET_ADDRESS || '',
    name: 'Ethereum'
  },
  polygon: {
    explorer: 'https://api.polygonscan.com/api',
    apiKey: POLYGONSCAN_API_KEY || '',
    wallet: POLYGON_WALLET_ADDRESS || '',
    name: 'Polygon'
  },
  bsc: {
    explorer: 'https://api.bscscan.com/api',
    apiKey: BSCSCAN_API_KEY || '',
    wallet: BSC_WALLET_ADDRESS || '',
    name: 'BSC'
  }
};

/**
 * Verify an Ethereum/Polygon/BSC transaction
 */
async function verifyEthereumTransaction(
  txHash: string,
  network: 'ethereum' | 'polygon' | 'bsc' = 'ethereum'
): Promise<any | null> {
  try {
    const config = chainConfigs[network];
    if (!config.apiKey || !config.wallet) {
      console.error(`${network} configuration missing`);
      return null;
    }

    // Get transaction receipt
    const url = `${config.explorer}?module=transaction&action=gettxreceiptbyhash&txhash=${txHash}&apikey=${config.apiKey}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== '1' || !data.result) {
      return null;
    }

    const receipt = data.result;

    // Verify transaction status (1 = success, 0 = failed)
    if (receipt.status !== '1') {
      return null;
    }

    // Verify payment to our wallet
    if (receipt.to.toLowerCase() !== config.wallet.toLowerCase()) {
      return null;
    }

    // Get value in ETH (from wei)
    const valueWei = BigInt(receipt.value);
    const valueEth = Number(valueWei) / 1e18;

    return {
      hash: txHash,
      amount: valueEth.toString(),
      from: receipt.from,
      to: receipt.to,
      status: 'ok'
    };
  } catch (error) {
    console.error(`${network} transaction verification error:`, error);
    return null;
  }
}

/**
 * Get token price in USD
 */
async function getTokenPrice(symbol: string): Promise<number> {
  const symbolMap: Record<string, string> = {
    ethereum: 'ethereum',
    polygon: 'matic-network',
    bsc: 'binancecoin'
  };

  try {
    const id = symbolMap[symbol] || symbol;
    const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`);
    const data = await response.json() as Record<string, { usd: number }>;
    return Object.values(data)[0]?.usd || 1000;
  } catch (error) {
    console.error('Price fetch error:', error);
    return 1000;
  }
}

export async function POST(req: NextRequest) {
  try {
    const tgUser = getTelegramUser(req);
    if (!tgUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { txHash, network = 'ethereum' } = await req.json();

    if (!txHash || typeof txHash !== 'string') {
      return NextResponse.json({ error: 'Invalid transaction hash' }, { status: 400 });
    }

    if (!['ethereum', 'polygon', 'bsc'].includes(network)) {
      return NextResponse.json({ error: 'Unsupported network' }, { status: 400 });
    }

    const config = chainConfigs[network];
    if (!config.wallet || !config.apiKey) {
      console.error(`${network} configuration missing`);
      return NextResponse.json({ error: 'Gateway configuration error' }, { status: 500 });
    }

    // Verify transaction
    const txData = await verifyEthereumTransaction(txHash, network as 'ethereum' | 'polygon' | 'bsc');
    if (!txData) {
      return NextResponse.json({ 
        verified: false,
        message: 'Transaction not found or not sent to our wallet' 
      }, { status: 400 });
    }

    const amount = parseFloat(txData.amount);
    const price = await getTokenPrice(network);
    const amountUsd = amount * price;

    return NextResponse.json({
      verified: true,
      txHash,
      amount,
      amountUsd,
      price,
      network,
      from: txData.from,
      to: txData.to
    });

  } catch (error: any) {
    console.error('Verify Ethereum Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
