# Multi-Network Crypto Payment Support

This guide covers adding support for multiple blockchains to BoostPilot.

## Supported Networks

- ✅ **TON** (Complete)
- ✅ **Ethereum** (Verification ready)
- ✅ **Polygon** (Verification ready)
- ✅ **BSC** (Binance Smart Chain - Verification ready)
- ⏳ **Solana** (Verification ready)
- 🎯 Future: Tezos, Aptos, Cardano

## Network-Specific Configuration

### TON Network

**Environment Variables:**
```
TON_WALLET_ADDRESS=UQB_ADDRESS_HERE
TONCENTER_API_KEY=API_KEY_HERE
NEXT_PUBLIC_TON_CONNECT_MANIFEST=https://domain.com/tonconnect-manifest.json
```

**Verification**: `/api/miniapp/payments/verify-ton`
**Characteristics**:
- Fastest block time (~5 seconds)
- Lowest fees
- Native TonConnect support
- Best for Telegram MiniApps

### Ethereum Network

**Environment Variables:**
```
ETH_WALLET_ADDRESS=0xYourEthereumAddress
ETHERSCAN_API_KEY=YOUR_API_KEY
```

**Verification**: `/api/miniapp/payments/verify-ethereum?network=ethereum`
**Characteristics**:
- Block time: ~12 seconds
- Higher fees (~$5-50)
- Most liquidity
- WalletConnect integration

### Polygon Network

**Environment Variables:**
```
POLYGON_WALLET_ADDRESS=0xYourPolygonAddress
POLYGONSCAN_API_KEY=YOUR_API_KEY
```

**Verification**: `/api/miniapp/payments/verify-ethereum?network=polygon`
**Characteristics**:
- Block time: ~2 seconds
- Very low fees (~$0.01-0.50)
- Good for micro-transactions
- Same as Ethereum but faster/cheaper

### Binance Smart Chain (BSC)

**Environment Variables:**
```
BSC_WALLET_ADDRESS=0xYourBscAddress
BSCSCAN_API_KEY=YOUR_API_KEY
```

**Verification**: `/api/miniapp/payments/verify-ethereum?network=bsc`
**Characteristics**:
- Block time: ~3 seconds
- Low fees (~$0.10-2)
- High throughput
- Good for mass adoption

### Solana Network

**Environment Variables:**
```
SOL_WALLET_ADDRESS=Your_Solana_Address
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

**Verification**: `/api/miniapp/payments/verify-solana`
**Characteristics**:
- Block time: ~400ms
- Very low fees (~$0.0001)
- High throughput
- Growing ecosystem

## Implementation Pattern

All networks follow the same pattern:

```
1. Frontend: User connects wallet
2. Frontend: User initiates payment
3. Frontend: Wallet signs and broadcasts transaction
4. Backend: Poll verification endpoint
5. Backend: Once verified, call edge function
6. Database: Credit user balance
7. Frontend: Show success
```

## Adding a New Network

### 1. Create Verification Endpoint

Create `/api/miniapp/payments/verify-{network}/route.ts`:

```typescript
export async function POST(req: NextRequest) {
  const { txHash } = await req.json();
  
  // Query blockchain
  const tx = await queryBlockchain(txHash);
  
  // Verify payment to our wallet
  if (tx.to !== WALLET_ADDRESS) return { verified: false };
  
  // Get current price
  const price = await getPrice();
  const amountUsd = tx.amount * price;
  
  return { verified: true, amountUsd, amount: tx.amount };
}
```

### 2. Update Wallet Adapter

In `src/lib/wallet/adapter.ts`:

```typescript
case 'mycoin':
  return new MyCoinWalletAdapter();
```

### 3. Create Network Config

Add to settings table:

```sql
INSERT INTO settings (key, value) VALUES ('mycoin_config', '{
  "enabled": true,
  "wallet": "0x...",
  "name": "My Coin",
  "description": "Pay with My Coin",
  "network": "mainnet",
  "allowed_currencies": ["MYCOIN"]
}');
```

### 4. Test

```bash
# Testnet
curl -X POST http://localhost:3000/api/miniapp/payments/verify-mycoin \
  -H "Content-Type: application/json" \
  -d '{"txHash": "test_tx_hash"}'
```

## Comparison Table

| Network | Block Time | Fees | Speed | Liquidity | Mobile |
|---------|-----------|------|-------|-----------|--------|
| TON | 5s | 🌟🌟🌟 | 🌟🌟🌟 | 🌟🌟 | 🌟🌟🌟 |
| Ethereum | 12s | 🌟 | 🌟 | 🌟🌟🌟 | 🌟 |
| Polygon | 2s | 🌟🌟🌟 | 🌟🌟🌟 | 🌟🌟 | 🌟🌟 |
| BSC | 3s | 🌟🌟 | 🌟🌟 | 🌟🌟 | 🌟🌟 |
| Solana | 400ms | 🌟🌟🌟 | 🌟🌟🌟 | 🌟 | 🌟 |

## API Explorer URLs

- **Ethereum**: https://etherscan.io
- **Polygon**: https://polygonscan.com
- **BSC**: https://bscscan.com
- **Solana**: https://solscan.io
- **TON**: https://tonviewer.com

## Price Data Sources

All networks use CoinGecko API (free, no auth needed):

```bash
# TON
https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd

# Ethereum
https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd

# Solana
https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd
```

## RPC Endpoints

### Mainnet
- **Ethereum**: https://eth.rpc.blxrbdn.com (or Infura, Alchemy)
- **Polygon**: https://polygon-rpc.com
- **BSC**: https://bsc-dataseed.binance.org:443
- **Solana**: https://api.mainnet-beta.solana.com
- **TON**: Toncenter API

### Testnet
- **Ethereum Sepolia**: https://sepolia.infura.io/v3/YOUR_KEY
- **Polygon Mumbai**: https://rpc-mumbai.maticvigil.com
- **BSC Testnet**: https://data-seed-prebsc-1-e.bnbchain.org:8545
- **Solana Devnet**: https://api.devnet.solana.com
- **TON Testnet**: Testnet Toncenter

## Security Best Practices

1. **Rate Limiting**: Limit verification requests per user/hour
2. **Dust Protection**: Minimum transaction amount ($5-10)
3. **Confirmation Depth**: Require multiple confirmations
   - TON: 1 finalized block
   - Ethereum: 12+ confirmations
   - Solana: 32 confirmations
4. **Double-Spend Check**: Verify transaction isn't orphaned
5. **Wallet Validation**: Verify address format before accepting
6. **Replay Protection**: Include chain ID in signature (EVM chains)

## Scaling Considerations

For high volume:

1. **Use webhooks** instead of polling (if supported)
2. **Batch verification** requests
3. **Cache prices** for 30-60 seconds
4. **Use paid RPC** providers for reliability
5. **Implement backpressure** on edge functions
6. **Set up monitoring** and alerts

## Example: Full Integration

```typescript
// 1. Frontend initiates
const wallet = useWallet('ethereum');
await wallet.connect();

// 2. User sends payment
const tx = await wallet.sendTransaction({
  to: ETH_WALLET_ADDRESS,
  value: ethers.utils.parseEther('0.01')
});

// 3. Backend verifies
const response = await fetch('/api/miniapp/payments/verify-ethereum', {
  method: 'POST',
  body: JSON.stringify({ txHash: tx.hash, network: 'ethereum' })
});
const { verified, amountUsd } = await response.json();

// 4. Process payment
if (verified) {
  const result = await fetch('/api/miniapp/payments/process-crypto', {
    method: 'POST',
    body: JSON.stringify({
      network: 'ethereum',
      txHash: tx.hash,
      amountUsd
    })
  });
}

// 5. Update UI
const { newBalance } = await result.json();
showSuccess(`Balance: $${newBalance}`);
```

## Monitoring & Alerts

Set up monitoring for:
- Failed transaction verifications
- Price API failures
- RPC endpoint downtime
- Unusual transaction amounts
- Duplicate transaction attempts

```sql
-- View payment trends
SELECT 
  DATE(created_at) as date,
  metadata->>'gateway' as network,
  COUNT(*) as count,
  SUM(amount::float) as total_usd
FROM transactions
WHERE type = 'add_fund'
GROUP BY date, network
ORDER BY date DESC;
```

## Future Additions

- [ ] Stablecoin support (USDC, USDT)
- [ ] Cross-chain bridging
- [ ] NFT minting for purchases
- [ ] Payment splitting (revenue sharing)
- [ ] Recurring/subscription payments
- [ ] Lightning Network (Bitcoin)
- [ ] Layer 2 optimization
