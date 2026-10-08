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

const TON_API_BASE = 'https://tonapi.io/v2'
const TON_WALLET_ADDRESS = process.env.TON_WALLET_ADDRESS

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

interface TonApiMessage {
  source?: { address?: string }
  destination?: { address?: string }
  value?: number | string
}

interface TonApiTransaction {
  hash?: string
  utime?: number
  success?: boolean
  in_msg?: TonApiMessage
}

export interface TonPaymentRecord {
  hash: string
  amount: number // TON
  from: string
  to: string
  utime: number
}

/**
 * Normalize a TON address (friendly base64/base64url or raw `workchain:hex`)
 * to lowercase raw form so addresses from TonConnect, TonAPI and env vars can
 * be compared. Throws on malformed input.
 */
export function tonAddressToRaw(address: string): string {
  const trimmed = (address || '').trim()
  if (/^-?\d+:[0-9a-f]{64}$/i.test(trimmed)) return trimmed.toLowerCase()
  const buf = Buffer.from(trimmed.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
  if (buf.length !== 36) throw new Error('Invalid TON address')
  const workchain = buf.readInt8(1)
  const hash = buf.subarray(2, 34).toString('hex')
  return `${workchain}:${hash}`
}

async function fetchTonTransaction(txHash: string): Promise<TonApiTransaction | null> {
  if (!TON_WALLET_ADDRESS) {
    console.error('TON wallet configuration missing')
    return null
  }
  if (!/^[0-9a-f]{64}$/i.test(txHash)) return null

  try {
    // TonAPI hash lookup — this endpoint requires no authentication.
    const response = await fetch(`${TON_API_BASE}/blockchain/transactions/${txHash.toLowerCase()}`)
    if (!response.ok) {
      console.error('TonAPI error:', response.status)
      return null
    }
    const tx = await response.json() as TonApiTransaction
    return tx && typeof tx.hash === 'string' ? tx : null
  } catch (error) {
    console.error('TonAPI fetch error:', error)
    return null
  }
}

/**
 * Validate a TonAPI transaction as an incoming payment to our wallet:
 * successful, positive value, in_msg destination = our wallet.
 */
function parseIncomingTonPayment(tx: TonApiTransaction, walletRaw: string): TonPaymentRecord | null {
  if (!tx.success || !tx.hash || typeof tx.utime !== 'number') return null
  const inMsg = tx.in_msg
  if (!inMsg?.source?.address || !inMsg.destination?.address) return null
  try {
    if (tonAddressToRaw(inMsg.destination.address) !== walletRaw) return null
  } catch {
    return null
  }
  const value = Number(inMsg.value || 0)
  if (value <= 0) return null
  return {
    hash: tx.hash,
    amount: value / 1e9,
    from: inMsg.source.address,
    to: inMsg.destination.address,
    utime: tx.utime,
  }
}

const TON_MAX_AGE_SEC = 24 * 60 * 60

async function verifyTon(txHash: string): Promise<{ amount: number; from: string; to: string } | null> {
  if (!TON_WALLET_ADDRESS) {
    console.error('TON wallet configuration missing')
    return null
  }

  const tx = await fetchTonTransaction(txHash)
  if (!tx) return null

  const payment = parseIncomingTonPayment(tx, tonAddressToRaw(TON_WALLET_ADDRESS))
  if (!payment) return null

  // Reject stale transactions so an old hash can never be replayed for credit.
  if (payment.utime < Math.floor(Date.now() / 1000) - TON_MAX_AGE_SEC) return null

  return { amount: payment.amount, from: payment.from, to: payment.to }
}

/**
 * Direct lookup when the caller already holds a real on-chain tx hash.
 */
export async function verifyTonPayment(txHash: string): Promise<TonPaymentRecord | null> {
  if (!TON_WALLET_ADDRESS) return null
  try {
    const tx = await fetchTonTransaction(txHash)
    if (!tx) return null
    const payment = parseIncomingTonPayment(tx, tonAddressToRaw(TON_WALLET_ADDRESS))
    if (!payment) return null
    if (payment.utime < Math.floor(Date.now() / 1000) - TON_MAX_AGE_SEC) return null
    return payment
  } catch (error) {
    console.error('verifyTonPayment error:', error)
    return null
  }
}

/**
 * TonConnect wallets return a message BOC instead of a tx hash, so after the
 * client sends a payment we scan our own wallet's recent incoming transactions
 * and match on: destination = our wallet, source = the payer's connected
 * address, value ≈ expected amount, and a fresh timestamp. Returns null when
 * nothing matches yet (the tx may still be propagating — the caller retries).
 */
export async function discoverTonPayment(options: {
  sender?: string
  amountTon?: number
  windowSec?: number
  limit?: number
}): Promise<TonPaymentRecord | null> {
  if (!TON_WALLET_ADDRESS) {
    console.error('TON wallet configuration missing')
    return null
  }

  let walletRaw: string
  let senderRaw: string | null = null
  try {
    walletRaw = tonAddressToRaw(TON_WALLET_ADDRESS)
    if (options.sender) senderRaw = tonAddressToRaw(options.sender)
  } catch (error) {
    console.error('Invalid TON address:', error)
    return null
  }

  const windowSec = options.windowSec ?? 900 // 15 minutes
  const now = Math.floor(Date.now() / 1000)
  const since = now - windowSec
  const limit = options.limit ?? 25

  try {
    const response = await fetch(
      `${TON_API_BASE}/blockchain/accounts/${encodeURIComponent(TON_WALLET_ADDRESS)}/transactions?limit=${limit}&sort=-utime`
    )
    if (!response.ok) {
      console.error('TonAPI account transactions error:', response.status)
      return null
    }

    const data = await response.json() as { transactions?: TonApiTransaction[] }

    const expectedNanotons =
      typeof options.amountTon === 'number' && options.amountTon > 0
        ? Math.round(options.amountTon * 1e9)
        : null
    // 1% (min 0.001 TON) absorbs rounding between the client's price quote
    // and the exact amount signed by the wallet.
    const tolerance = expectedNanotons !== null ? Math.max(1_000_000, Math.round(expectedNanotons * 0.01)) : 0

    for (const tx of data.transactions || []) {
      const payment = parseIncomingTonPayment(tx, walletRaw)
      if (!payment) continue
      if (payment.utime < since || payment.utime > now + 60) continue
      if (senderRaw) {
        try {
          if (tonAddressToRaw(payment.from) !== senderRaw) continue
        } catch {
          continue
        }
      }
      const valueNanotons = Math.round(payment.amount * 1e9)
      if (expectedNanotons !== null && Math.abs(valueNanotons - expectedNanotons) > tolerance) continue
      return payment
    }
  } catch (error) {
    console.error('discoverTonPayment error:', error)
  }

  return null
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