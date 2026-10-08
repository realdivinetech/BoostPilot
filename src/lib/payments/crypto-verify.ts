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

import { TON_USDT_MASTER_DEFAULT, USDT_DECIMALS } from '../ton/config'

export type CryptoNetwork = 'ton' | 'ethereum' | 'polygon' | 'bsc' | 'solana'
/** Which TON asset a payment arrives in: the native coin (Gram) or a jetton. */
export type PaymentToken = 'gram' | 'usdt'

export interface VerifiedCryptoPayment {
  found: boolean
  hash: string
  network: CryptoNetwork
  amount: number // token amount (GRAM / USDT / ETH / MATIC / BNB / SOL)
  amountUsd: number
  price: number // token -> USD price used for amountUsd
  from: string
  to: string
}

const TON_API_BASE = 'https://tonapi.io/v2'
const TON_WALLET_ADDRESS = process.env.TON_WALLET_ADDRESS
const TON_USDT_MASTER = process.env.TON_USDT_MASTER_ADDRESS || TON_USDT_MASTER_DEFAULT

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

/**
 * USD price for the asset a payment arrives in. GRAM uses the TON market
 * price; USDT uses TonAPI rates keyed by the jetton master (stablecoin, 1:1).
 * Both share one source between verify and process so credits stay consistent.
 */
export async function getTokenPriceUsd(token: PaymentToken): Promise<number> {
  if (token === 'usdt') {
    try {
      const response = await fetch(
        `${TON_API_BASE}/rates?tokens=${encodeURIComponent(TON_USDT_MASTER)}&currencies=usd`
      )
      const data = await response.json() as {
        rates?: Record<string, { prices?: Record<string, number> }>
      }
      const price = data.rates?.[TON_USDT_MASTER]?.prices?.USD
      if (typeof price === 'number' && price > 0) return price
    } catch (error) {
      console.error('TonAPI USDT rate error:', error)
    }
    return 1 // USDT is a stablecoin — safe fallback
  }
  return getPriceUsd('the-open-network', 5)
}

const jettonWalletCache = new Map<string, { address: string; fetchedAt: number }>()
const JETTON_WALLET_TTL_MS = 10 * 60 * 1000

/**
 * Resolve the jetton-wallet contract that holds an owner's USDT balance,
 * via the master contract's get_wallet_address get-method. Results are
 * cached briefly (the mapping is immutable per owner).
 */
export async function getJettonWalletAddress(master: string, ownerRaw: string): Promise<string | null> {
  const key = `${master}:${ownerRaw}`
  const cached = jettonWalletCache.get(key)
  if (cached && Date.now() - cached.fetchedAt < JETTON_WALLET_TTL_MS) return cached.address

  try {
    const response = await fetch(
      `${TON_API_BASE}/blockchain/accounts/${encodeURIComponent(master)}/methods/get_wallet_address`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ args: [{ type: 'slice', value: ownerRaw }] }),
      }
    )
    if (!response.ok) {
      console.error('TonAPI get_wallet_address error:', response.status)
      return null
    }
    const data = await response.json() as {
      success?: boolean
      decoded?: { jetton_wallet_address?: string }
    }
    const address = data.decoded?.jetton_wallet_address
    if (data.success !== true || !address) return null
    jettonWalletCache.set(key, { address, fetchedAt: Date.now() })
    return address
  } catch (error) {
    console.error('getJettonWalletAddress error:', error)
    return null
  }
}

interface TonApiMessage {
  source?: { address?: string }
  destination?: { address?: string }
  value?: number | string
  op_code?: string
  decoded_op_name?: string
  decoded_body?: {
    amount?: string
    from?: string
    sender?: string
  }
}

interface TonApiTransaction {
  hash?: string
  utime?: number
  success?: boolean
  account?: { address?: string }
  in_msg?: TonApiMessage
}

interface JettonOperation {
  operation?: string
  utime?: number
  transaction_hash?: string
  source?: { address?: string }
  destination?: { address?: string }
  amount?: string // quanta (minimal units)
}

export interface TonPaymentRecord {
  hash: string
  amount: number // token units (GRAM or USDT)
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
 * `token` selects which asset to validate (native Gram vs. USDT jetton).
 */
export async function verifyTonPayment(
  txHash: string,
  token: PaymentToken = 'gram'
): Promise<TonPaymentRecord | null> {
  if (token === 'usdt') return verifyTonUsdt(txHash)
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
 * Direct lookup for an incoming USDT transfer. The tx must live on OUR jetton
 * wallet (so a transfer to someone else's contract can never be replayed),
 * carry an internal jetton transfer in_msg, and be fresh.
 */
async function verifyTonUsdt(txHash: string): Promise<TonPaymentRecord | null> {
  if (!TON_WALLET_ADDRESS) return null
  try {
    const ourJettonWallet = await getJettonWalletAddress(TON_USDT_MASTER, tonAddressToRaw(TON_WALLET_ADDRESS))
    if (!ourJettonWallet) return null
    const jettonWalletRaw = tonAddressToRaw(ourJettonWallet)

    const tx = await fetchTonTransaction(txHash)
    if (!tx || !tx.success || !tx.hash || typeof tx.utime !== 'number' || !tx.account?.address) return null
    if (tonAddressToRaw(tx.account.address) !== jettonWalletRaw) return null
    if (tx.utime < Math.floor(Date.now() / 1000) - TON_MAX_AGE_SEC) return null

    const inMsg = tx.in_msg
    const isInternalTransfer =
      inMsg?.decoded_op_name === 'jetton_internal_transfer' || inMsg?.op_code === '0x178d4519'
    if (!isInternalTransfer) return null
    const amountQuanta = Number(inMsg?.decoded_body?.amount || 0)
    const from = inMsg?.decoded_body?.from
    if (!Number.isFinite(amountQuanta) || amountQuanta <= 0 || !from) return null

    return {
      hash: tx.hash,
      amount: amountQuanta / 10 ** USDT_DECIMALS,
      from,
      to: TON_WALLET_ADDRESS,
      utime: tx.utime,
    }
  } catch (error) {
    console.error('verifyTonUsdt error:', error)
    return null
  }
}

/**
 * USDT discovery: scan our wallet's jetton transfer history and match on
 * destination = our owner wallet, source = the payer's owner wallet,
 * amount ≈ expected quanta, and a fresh timestamp. Unlike GRAM, a sender is
 * always required — with no payer to match, any watcher could claim credit.
 */
async function discoverTonUsdtPayment(options: {
  sender: string
  amount?: number
  windowSec?: number
  limit?: number
}): Promise<TonPaymentRecord | null> {
  if (!TON_WALLET_ADDRESS) {
    console.error('TON wallet configuration missing')
    return null
  }

  let walletRaw: string
  let senderRaw: string
  try {
    walletRaw = tonAddressToRaw(TON_WALLET_ADDRESS)
    senderRaw = tonAddressToRaw(options.sender)
  } catch (error) {
    console.error('Invalid TON address:', error)
    return null
  }

  const windowSec = options.windowSec ?? 900 // 15 minutes
  const now = Math.floor(Date.now() / 1000)
  const since = now - windowSec
  const limit = options.limit ?? 100

  try {
    const response = await fetch(
      `${TON_API_BASE}/jettons/${encodeURIComponent(TON_USDT_MASTER)}/accounts/${encodeURIComponent(walletRaw)}/history?limit=${limit}`
    )
    if (!response.ok) {
      console.error('TonAPI jetton history error:', response.status)
      return null
    }

    const data = await response.json() as { operations?: JettonOperation[] }

    const quantaPerToken = 10 ** USDT_DECIMALS
    const expectedQuanta =
      typeof options.amount === 'number' && options.amount > 0
        ? Math.round(options.amount * quantaPerToken)
        : null
    // 1% (min 0.01 USDT) absorbs rounding between the client's price quote
    // and the exact amount signed by the wallet.
    const tolerance = expectedQuanta !== null ? Math.max(10_000, Math.round(expectedQuanta * 0.01)) : 0

    for (const op of data.operations || []) {
      if (op.operation !== 'transfer') continue
      if (!op.transaction_hash || typeof op.utime !== 'number') continue
      if (op.utime < since || op.utime > now + 60) continue
      if (!op.source?.address || !op.destination?.address) continue
      try {
        if (tonAddressToRaw(op.destination.address) !== walletRaw) continue // incoming only
        if (tonAddressToRaw(op.source.address) !== senderRaw) continue // payer must match
      } catch {
        continue
      }
      const quanta = Number(op.amount || 0)
      if (!Number.isFinite(quanta) || quanta <= 0) continue
      if (expectedQuanta !== null && Math.abs(quanta - expectedQuanta) > tolerance) continue
      return {
        hash: op.transaction_hash,
        amount: quanta / quantaPerToken,
        from: op.source.address,
        to: op.destination.address,
        utime: op.utime,
      }
    }
  } catch (error) {
    console.error('discoverTonUsdtPayment error:', error)
  }

  return null
}

/**
 * TonConnect wallets return a message BOC instead of a tx hash, so after the
 * client sends a payment we scan recent incoming transfers and match on:
 * destination = our wallet, source = the payer's connected address, value ≈
 * expected amount, and a fresh timestamp. Returns null when nothing matches
 * yet (the tx may still be propagating — the caller retries).
 */
export async function discoverTonPayment(options: {
  sender?: string
  amount?: number
  amountTon?: number // back-compat alias for `amount`
  token?: PaymentToken
  windowSec?: number
  limit?: number
}): Promise<TonPaymentRecord | null> {
  const token: PaymentToken = options.token === 'usdt' ? 'usdt' : 'gram'
  const amount = typeof options.amount === 'number' ? options.amount : options.amountTon

  if (token === 'usdt') {
    if (!options.sender) return null // payer identity is mandatory for jettons
    return discoverTonUsdtPayment({
      sender: options.sender,
      amount,
      windowSec: options.windowSec,
      limit: options.limit,
    })
  }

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
      typeof amount === 'number' && amount > 0 ? Math.round(amount * 1e9) : null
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
  network: CryptoNetwork,
  token: PaymentToken = 'gram'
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
      const tx = token === 'usdt' ? await verifyTonUsdt(txHash) : await verifyTon(txHash)
      if (!tx) return base
      const price = await getTokenPriceUsd(token)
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