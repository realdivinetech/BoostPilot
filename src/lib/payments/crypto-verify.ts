/**
 * Server-side payment verification for the crypto top-up routes.
 *
 * process-crypto / process-ton previously forwarded the CLIENT-supplied
 * txHash + amountUsd straight to the crediting edge functions, so anyone with
 * a Telegram session could submit a fake hash and arbitrary USD amount and be
 * credited for it. This module re-runs the same on-chain checks used by the
 * verify-* endpoints and derives the USD amount from the chain — the caller
 * must ignore any amount from the client.
 */

export type CryptoNetwork = 'ton' | 'ethereum' | 'polygon' | 'bsc' | 'solana'

export interface VerifiedCryptoPayment {
  found: boolean
  hash: string
  network: CryptoNetwork
  amount: number // token amount (TON / ETH / MATIC / BNB / SOL)
  amountUsd: number
  price: number // token -> USD price used for amountUsd
  from: string
  to: string
}

const TONCENTER_API_URL = 'https://tonapi.io/v2'
const TON_WALLET_ADDRESS = process.env.TON_WALLET_ADDRESS
const TONCENTER_API_KEY = process.env.TONCENTER_API_KEY

const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com'
const SOL_WALLET_ADDRESS = process.env.SOL_WALLET_ADDRESS

interface ChainConfig {
  explorer: string
  apiKey: string
  wallet: string
}

const chainConfigs: Record<'ethereum' | 'polygon' | 'bsc', ChainConfig> = {
  ethereum: {
    explorer: 'https://api.etherscan.io/api',
    apiKey: process.env.ETHERSCAN_API_KEY || '',
    wallet: process.env.ETH_WALLET_ADDRESS || '',
  },
  polygon: {
    explorer: 'https://api.polygonscan.com/api',
    apiKey: process.env.POLYGONSCAN_API_KEY || '',
    wallet: process.env.POLYGON_WALLET_ADDRESS || '',
  },
  bsc: {
    explorer: 'https://api.bscscan.com/api',
    apiKey: process.env.BSCSCAN_API_KEY || '',
    wallet: process.env.BSC_WALLET_ADDRESS || '',
  },
}

async function getPriceUsd(id: string, fallback: number): Promise<number> {
  try {
    const response = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`)
    const data = await response.json() as Record<string, { usd?: number }>
    return Object.values(data)[0]?.usd || fallback
  } catch (error) {
    console.error(`Price fetch error (${id}):`, error)
    return fallback
  }
}

async function verifyTon(txHash: string): Promise<{ amount: number; from: string; to: string } | null> {
  if (!TONCENTER_API_KEY || !TON_WALLET_ADDRESS) {
    console.error('TON configuration missing')
    return null
  }

  const response = await fetch(`${TONCENTER_API_URL}/transactions?hash=${txHash}`, {
    headers: {
      'Authorization': `Bearer ${TONCENTER_API_KEY}`,
      'Content-Type': 'application/json',
    },
  })

  if (!response.ok) {
    console.error('Toncenter API error:', response.status)
    return null
  }

  const data = await response.json()
  const transaction = data.transactions?.[0]
  if (!transaction) return null

  // Verify it is an outgoing transfer to our wallet and finalized (block_ref set).
  const outgoing = transaction.out_msgs?.[0]
  if (!outgoing || outgoing.destination?.address !== TON_WALLET_ADDRESS) return null
  if (!transaction.in_msg?.source || !transaction.block_ref?.seq_no) return null

  return {
    amount: Number(outgoing.value || '0') / 1e9,
    from: outgoing.source?.address || '',
    to: outgoing.destination?.address || '',
  }
}

async function verifyEvm(
  txHash: string,
  network: 'ethereum' | 'polygon' | 'bsc'
): Promise<{ amount: number; from: string; to: string } | null> {
  const config = chainConfigs[network]
  if (!config.apiKey || !config.wallet) {
    console.error(`${network} configuration missing`)
    return null
  }

  const url = `${config.explorer}?module=transaction&action=gettxreceiptbyhash&txhash=${txHash}&apikey=${config.apiKey}`
  const response = await fetch(url)
  const data = await response.json()

  if (data.status !== '1' || !data.result) return null
  const receipt = data.result
  if (receipt.status !== '1') return null
  if (receipt.to?.toLowerCase() !== config.wallet.toLowerCase()) return null

  return {
    amount: Number(BigInt(receipt.value || '0')) / 1e18,
    from: receipt.from || '',
    to: receipt.to || '',
  }
}

async function verifySolana(txHash: string): Promise<{ amount: number; from: string; to: string } | null> {
  if (!SOL_WALLET_ADDRESS) {
    console.error('SOL wallet configuration missing')
    return null
  }

  const statusResponse = await fetch(SOLANA_RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getSignatureStatus',
      params: [txHash, { searchTransactionHistory: true }],
    }),
  })
  const statusData = await statusResponse.json()
  if (statusData.result?.value?.confirmationStatus !== 'finalized') return null

  const txResponse = await fetch(SOLANA_RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [txHash, 'jsonParsed'],
    }),
  })
  const txData = await txResponse.json()
  const tx = txData.result
  if (!tx || !tx.transaction?.message?.accountKeys) return null

  const transaction = tx.transaction
  let transferAmount = 0
  for (const instruction of transaction.message.instructions || []) {
    if (instruction.program === 'system' && instruction.parsed?.type === 'transfer') {
      if (instruction.parsed.info?.destination === SOL_WALLET_ADDRESS) {
        transferAmount += instruction.parsed.info?.lamports || 0
      }
    }
  }

  if (transferAmount === 0) return null
  return {
    amount: transferAmount / 1e9,
    from: transaction.message.accountKeys[0]?.pubkey || '',
    to: SOL_WALLET_ADDRESS,
  }
}

/**
 * Verify a crypto payment on-chain and derive the USD value. Returns
 * found:false when the transaction is missing, not to our wallet, not
 * finalized, or the network config is absent. amountUsd is always computed
 * server-side from the chain amount — never from client input.
 */
export async function verifyCryptoPayment(
  txHash: string,
  network: CryptoNetwork
): Promise<VerifiedCryptoPayment> {
  const base: VerifiedCryptoPayment = {
    found: false,
    hash: txHash,
    network,
    amount: 0,
    amountUsd: 0,
    price: 0,
    from: '',
    to: '',
  }

  try {
    if (network === 'ton') {
      const tx = await verifyTon(txHash)
      if (!tx) return base
      const price = await getPriceUsd('the-open-network', 5)
      return { ...base, found: true, ...tx, price, amountUsd: tx.amount * price }
    }

    if (network === 'solana') {
      const tx = await verifySolana(txHash)
      if (!tx) return base
      const price = await getPriceUsd('solana', 100)
      return { ...base, found: true, ...tx, price, amountUsd: tx.amount * price }
    }

    const tx = await verifyEvm(txHash, network)
    if (!tx) return base
    const symbolMap: Record<'ethereum' | 'polygon' | 'bsc', string> = {
      ethereum: 'ethereum',
      polygon: 'matic-network',
      bsc: 'binancecoin',
    }
    const price = await getPriceUsd(symbolMap[network], 1000)
    return { ...base, found: true, ...tx, price, amountUsd: tx.amount * price }
  } catch (error) {
    console.error(`verifyCryptoPayment error (${network}):`, error)
    return base
  }
}