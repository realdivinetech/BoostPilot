# 🔑 API Keys & Configuration Setup Guide

**Purpose**: Get all API keys and wallet addresses needed for multi-network payments  
**Networks**: Ethereum, Polygon, BSC, Solana  

---

## 1️⃣ ETHEREUM CONFIGURATION

### Get Etherscan API Key

**Step 1**: Go to https://etherscan.io/apis

**Step 2**: Click "Sign Up"

**Step 3**: Register or sign in

**Step 4**: Create new API key:
- Click "Create App Key"
- App Name: "BoostPilot Payments"
- Click "Create"

**Step 5**: Copy the API key

**Step 6**: Get your Ethereum wallet address
- Use MetaMask or similar
- Format: `0x` followed by 40 hex characters

**Add to `.env.local`**:
```dotenv
ETH_WALLET_ADDRESS=0xYourEthereumAddress
ETHERSCAN_API_KEY=YourEtherscanKey
```

### Testing on Sepolia Testnet
- Get testnet ETH: https://sepoliafaucet.com
- Explorer: https://sepolia.etherscan.io

---

## 2️⃣ POLYGON (MATIC) CONFIGURATION

### Get Polygonscan API Key

**Step 1**: Go to https://polygonscan.com/apis

**Step 2**: Click "Sign Up"

**Step 3**: Register or sign in

**Step 4**: Create new API key:
- Click "Create App Key"
- App Name: "BoostPilot Payments"
- Click "Create"

**Step 5**: Copy the API key

**Step 6**: Get your Polygon wallet address
- Same as Ethereum format: `0x...`
- Can reuse same address from Ethereum
- OR create new one (both work)

**Add to `.env.local`**:
```dotenv
POLYGON_WALLET_ADDRESS=0xYourPolygonAddress
POLYGONSCAN_API_KEY=YourPolygonscanKey
```

### Testing on Mumbai Testnet
- Get testnet MATIC: https://faucet.polygon.technology/
- Explorer: https://mumbai.polygonscan.com

---

## 3️⃣ BINANCE SMART CHAIN (BSC) CONFIGURATION

### Get BscScan API Key

**Step 1**: Go to https://bscscan.com/apis

**Step 2**: Click "Sign Up"

**Step 3**: Register or sign in

**Step 4**: Create new API key:
- Click "Create App Key"
- App Name: "BoostPilot Payments"
- Click "Create"

**Step 5**: Copy the API key

**Step 6**: Get your BSC wallet address
- Same as Ethereum format: `0x...`
- Can reuse same address from Ethereum
- OR create new one (both work)

**Add to `.env.local`**:
```dotenv
BSC_WALLET_ADDRESS=0xYourBscAddress
BSCSCAN_API_KEY=YourBscscanKey
```

### Testing on BSC Testnet
- Get testnet BNB: https://testnet.binance.org/faucet
- Explorer: https://testnet.bscscan.com

---

## 4️⃣ SOLANA CONFIGURATION

### Get Solana Wallet Address

**Option 1: Create New Wallet (Recommended)**

```bash
# Using Solana CLI
solana-keygen new

# Save the public key (starts with address)
# This is your SOL_WALLET_ADDRESS
```

**Option 2: Use Phantom Wallet**
- Install Phantom: https://phantom.app
- Create Solana wallet
- Copy public address

**Option 3: Use Solflare**
- Go to https://solflare.com
- Create Solana wallet
- Copy public address

### Get Solana RPC URL

**Option 1: Free (Mainnet-beta)**
```
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```
- Rate limited (~40 requests/10 seconds)
- Good for testing

**Option 2: Paid (Better Reliability)**

Go to https://www.quicknode.com
- Sign up (free tier available)
- Create Solana endpoint
- Select "Mainnet-beta"
- Copy HTTPS endpoint URL

```
SOLANA_RPC_URL=https://your-rpc-url.quiknode.pro/
```

**Option 3: Self-Hosted (Advanced)**
- Run your own Solana validator
- Full control and no rate limits

**Add to `.env.local`**:
```dotenv
SOL_WALLET_ADDRESS=YourSolanaPublicAddress
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

### Testing on Devnet
- Get devnet SOL: https://solfaucet.com
- RPC: `https://api.devnet.solana.com`
- Explorer: https://explorer.solana.com?cluster=devnet

---

## ✅ Complete Configuration Template

```dotenv
# ====================
# ETHEREUM MAINNET
# ====================
ETH_WALLET_ADDRESS=0x
ETHERSCAN_API_KEY=

# ====================
# POLYGON (MATIC)
# ====================
POLYGON_WALLET_ADDRESS=0x
POLYGONSCAN_API_KEY=

# ====================
# BINANCE SMART CHAIN
# ====================
BSC_WALLET_ADDRESS=0x
BSCSCAN_API_KEY=

# ====================
# SOLANA
# ====================
SOL_WALLET_ADDRESS=
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

---

## 🧪 Testing Strategy

### Test in This Order

**Phase 1: Testnet** (Safe, free)
1. Get testnet tokens for each network
2. Send test transactions
3. Verify endpoint detects them
4. Verify amounts calculate correctly

**Phase 2: Mainnet Tiny** (Real money, minimal risk)
1. Send very small amounts ($0.01-0.10)
2. Verify everything works on real chain
3. Monitor for errors

**Phase 3: Mainnet Normal** (Full deployment)
1. Deploy to production
2. Monitor for 24 hours
3. Scale up

---

## 🔍 Quick Verification

### For Each Network, Test:

```bash
# TON
curl -X POST http://localhost:3000/api/miniapp/payments/verify-ton \
  -H "Content-Type: application/json" \
  -d '{"txHash": "TEST_HASH"}'

# Ethereum
curl -X POST http://localhost:3000/api/miniapp/payments/verify-ethereum \
  -H "Content-Type: application/json" \
  -d '{"txHash": "0xTEST_HASH", "network": "ethereum"}'

# Polygon
curl -X POST http://localhost:3000/api/miniapp/payments/verify-ethereum \
  -H "Content-Type: application/json" \
  -d '{"txHash": "0xTEST_HASH", "network": "polygon"}'

# BSC
curl -X POST http://localhost:3000/api/miniapp/payments/verify-ethereum \
  -H "Content-Type: application/json" \
  -d '{"txHash": "0xTEST_HASH", "network": "bsc"}'

# Solana
curl -X POST http://localhost:3000/api/miniapp/payments/verify-solana \
  -H "Content-Type: application/json" \
  -d '{"txHash": "TEST_SIGNATURE"}'
```

---

## 📋 Checklist

### Get API Keys
- [ ] Etherscan API Key
- [ ] Polygonscan API Key
- [ ] BscScan API Key

### Get Wallet Addresses
- [ ] Ethereum Mainnet wallet address
- [ ] Polygon wallet address (can reuse)
- [ ] BSC wallet address (can reuse)
- [ ] Solana wallet address (create new)

### Get RPC Endpoint
- [ ] Solana RPC URL (use free or paid)

### Update `.env.local`
- [ ] ETH_WALLET_ADDRESS + ETHERSCAN_API_KEY
- [ ] POLYGON_WALLET_ADDRESS + POLYGONSCAN_API_KEY
- [ ] BSC_WALLET_ADDRESS + BSCSCAN_API_KEY
- [ ] SOL_WALLET_ADDRESS + SOLANA_RPC_URL

### Test Configuration
- [ ] Verify each endpoint works
- [ ] Send test transactions
- [ ] Confirm amounts calculate correctly
- [ ] Test duplicate detection

### Deploy
- [ ] Deploy edge function
- [ ] Deploy to production
- [ ] Monitor logs

---

## 💡 Pro Tips

### Wallet Reuse
- Ethereum and Polygon can use the **same wallet address**
- BSC should use **same address** too
- Solana **must use different address** (different blockchain)

### API Key Security
- Don't commit to GitHub
- Keep in `.env.local` only
- Rotate keys regularly
- Use separate keys per environment

### Rate Limiting
- Etherscan: 5 calls/second (free tier)
- Polygonscan: 5 calls/second (free tier)
- BscScan: 10 calls/second (free tier)
- Solana: 40 requests/10 seconds (free tier)

### Costs
- Etherscan API: FREE ✅
- Polygonscan API: FREE ✅
- BscScan API: FREE ✅
- Solana RPC: FREE (with limits) ✅ or $9-99/month (paid)

---

## 🆘 Troubleshooting

### "API key invalid"
- Check you copied the entire key
- Check it's from the correct explorer
- Wait a few minutes for key activation

### "Invalid wallet address"
- Check format (0x... for ETH/MATIC/BSC)
- Check it's a valid address (Etherscan link works)
- No spaces or special characters

### "Invalid RPC URL"
- Check URL is complete
- Test with: `curl -X POST -H "Content-Type: application/json" -d '{...}' YOUR_URL`
- Use simpler endpoint if complex fails

### "Rate limited"
- Reduce request frequency
- Use paid tier
- Implement caching

---

**📝 Save this guide for future reference!**

All API keys and configurations needed for multi-network payments are listed here.
