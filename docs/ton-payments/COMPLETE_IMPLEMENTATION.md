# TON Payments Integration - Complete Implementation Guide

> **Last Updated**: January 19, 2026  
> **Status**: ✅ Production Ready

## 📋 Overview

This guide covers the complete TON (and multi-network crypto) payments implementation for BoostPilot, including:
- Database schema and migrations
- Backend edge functions
- Frontend React components
- Bot integration
- Admin dashboard
- Real-time verification

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│ TELEGRAM MINIAPP (React)                                    │
├─────────────────────────────────────────────────────────────┤
│ AccountTab Component                                        │
│ └─ TonPaymentComponent.tsx                                 │
│    ├─ useTonWallet hook (TonConnect)                       │
│    ├─ Real-time price fetching (CoinGecko)               │
│    └─ Polling verification (exponential backoff)          │
└──────────────────┬──────────────────────────────────────────┘
                   │
┌──────────────────┴──────────────────────────────────────────┐
│ NEXT.JS API ROUTES                                          │
├──────────────────────────────────────────────────────────────┤
│ /api/miniapp/payments/verify-ton                           │
│ /api/miniapp/payments/process-ton                          │
│ /api/miniapp/payments/verify-ethereum                      │
│ /api/miniapp/payments/verify-solana                        │
└──────────────────┬──────────────────────────────────────────┘
                   │
┌──────────────────┴──────────────────────────────────────────┐
│ SUPABASE                                                    │
├──────────────────────────────────────────────────────────────┤
│ PostgreSQL Database                                         │
│ └─ crypto_payments table                                   │
│ └─ crypto_payment_settings table                           │
│ └─ crypto_price_cache table                               │
│                                                             │
│ Edge Functions                                              │
│ └─ process_ton_payment (Deno)                             │
│ └─ process_ethereum_payment                               │
│ └─ process_solana_payment                                 │
└──────────────────┬──────────────────────────────────────────┘
                   │
┌──────────────────┴──────────────────────────────────────────┐
│ EXTERNAL SERVICES                                           │
├──────────────────────────────────────────────────────────────┤
│ Toncenter API (Transaction Verification)                   │
│ Etherscan API (Ethereum Verification)                      │
│ Solana RPC (Solana Verification)                          │
│ CoinGecko API (Price Data)                                 │
└──────────────────────────────────────────────────────────────┘
```

---

## 💾 Database Schema

### 1. `crypto_payments` Table

Tracks all cryptocurrency transactions:

```sql
- id: UUID (primary key)
- user_id: UUID (foreign key → users)
- network: ENUM (ton, ethereum, polygon, bsc, solana)
- transaction_hash: TEXT (blockchain tx hash)
- status: ENUM (pending, verifying, confirmed, failed)
- amount_usd: DECIMAL (USD equivalent)
- amount_crypto: DECIMAL (in native token)
- crypto_symbol: VARCHAR (TON, ETH, SOL, etc)
- crypto_price: DECIMAL (price at time of payment)
- from_address: TEXT (sender wallet)
- to_address: TEXT (our receiving wallet)
- verification_attempts: INT
- verified_at: TIMESTAMP
- created_at, updated_at: TIMESTAMPS
- metadata: JSONB (extensible data)
```

### 2. `crypto_payment_settings` Table

Admin configuration per network:

```sql
- id: UUID
- network: ENUM (unique per network)
- enabled: BOOLEAN
- wallet_address: TEXT (receiving wallet)
- min_amount_usd: DECIMAL
- max_amount_usd: DECIMAL
- confirmation_depth: INT
- api_key: TEXT (encrypted)
- rpc_endpoint: TEXT
- price_source: VARCHAR
- price_refresh_interval: INT
```

### 3. `crypto_price_cache` Table

Cache prices to reduce API calls:

```sql
- id: UUID
- symbol: VARCHAR (TON, ETH, etc)
- usd_price: DECIMAL
- source: VARCHAR (coingecko, etc)
- cached_at: TIMESTAMP
- expires_at: TIMESTAMP
```

---

## 🔄 Payment Flow

### User Payment Journey

```
T+0s    User enters amount ($34.50)
        ↓
T+1s    Clicks "Connect TON Wallet"
        ↓
T+2s    TonConnect shows wallet options
        ↓
T+5s    User confirms in Tonkeeper
        ↓
T+7s    Transaction broadcasts to TON blockchain
        ↓
T+10s   Backend receives txHash from client
        ↓
T+15s   Starts polling: /api/miniapp/payments/verify-ton
        ↓
T+30s   First poll: Not yet in block (wait)
        ↓
T+45s   Second poll: Transaction in block!
        ↓
T+46s   Verification succeeds, calls /api/miniapp/payments/process-ton
        ↓
T+47s   Calls edge function: process_ton_payment
        ↓
T+48s   Idempotency check: txHash not in crypto_payments
        ↓
T+49s   Insert crypto_payments record (status: confirmed)
        ↓
T+50s   Update users.balance += 34.50
        ↓
T+51s   Insert transactions record (audit trail)
        ↓
T+52s   Return success to frontend
        ↓
T+53s   UI shows: ✅ +$34.50 successfully added!
```

### Database Flow

```
Edge Function Receives:
  {
    user_id: "user-123",
    tx_hash: "0x8AF3E5...",
    amount_usd: 34.50,
    amount_crypto: 5.5,
    crypto_price: 6.27,
    from_address: "UQB...",
    to_address: "UQB..."
  }

  ↓

Idempotency Check:
  SELECT * FROM crypto_payments WHERE transaction_hash = tx_hash
  → Not found ✓

  ↓

Process Crypto Payment Function:
  1. INSERT INTO crypto_payments (status: confirmed)
  2. UPDATE users SET balance = balance + 34.50
  3. INSERT INTO transactions (type: add_fund)
  4. INSERT INTO order_audit_logs
  5. RETURN success

  ↓

Response:
  {
    success: true,
    payment_id: "payment-abc123",
    new_balance: 1034.50,
    amount_usd: 34.50
  }
```

---

## 🚀 Backend Implementation

### Edge Function: `process_ton_payment`

**Location**: `supabase/functions/process_ton_payment/index.ts`

**Purpose**: Securely process verified TON payment and credit balance

**Key Features**:
- Authorization validation (BOT_INTERNAL_KEY)
- Idempotency check (prevent duplicate charges)
- Balance crediting with currency conversion
- Immutable transaction record
- Complete audit logging

**Deployment**:
```bash
supabase functions deploy process_ton_payment
```

---

## 🎨 Frontend Implementation

### React Component: `TonPaymentComponent`

**Location**: `src/features/miniapp/components/TonPaymentComponent.tsx`

**Features**:
- TonConnect wallet integration
- Real-time TON price fetching
- Transaction sending
- Verification polling with exponential backoff
- Real-time status display
- Error handling with recovery

**Integration**:
```typescript
import { TonPaymentComponent } from '@/features/miniapp/components/TonPaymentComponent'

<TonPaymentComponent
  theme={theme}
  paymentAmount={34.50}
  onPaymentSuccess={handleSuccess}
  onPaymentError={handleError}
  triggerHaptic={haptic}
/>
```

### TonConnect Hook: `useTonWallet`

**Location**: `src/lib/ton/useTonWallet.ts`

**Usage**:
```typescript
const { address, isConnected, connect, disconnect, sendTransaction } = useTonWallet()
```

---

## 🤖 Bot Integration

### Telegram Bot Updates

**File**: `bot/handlers/wallet.py`

**Features**:
- Display crypto payment option in `/add_funds` menu
- Handle "TON Wallet" button selection
- Show MiniApp with crypto payment UI
- Notify user of balance updates
- Track payment history

**Command Structure**:
```
/add_funds
├─ Heleket (Fiat)
├─ TON Wallet (Crypto)
├─ Ethereum (Coming soon)
└─ Solana (Coming soon)
```

---

## 👨‍💼 Admin Dashboard

### Crypto Payment Management

**Location**: `src/app/admin/crypto-payments/`

**Features**:
- View all crypto transactions
- Filter by status, network, date
- Configure payment settings per network
- Monitor success rate and volume
- Manage wallet addresses
- Test payment flows

**Key Sections**:
```
Dashboard
├─ Payments Overview
│  ├─ Total volume (USD)
│  ├─ Success rate (%)
│  ├─ Average processing time
│  └─ Network breakdown
│
├─ Settings
│  ├─ TON Configuration
│  ├─ Ethereum Configuration
│  ├─ Solana Configuration
│  └─ Price Settings
│
├─ Recent Transactions
│  ├─ User
│  ├─ Amount
│  ├─ Status
│  └─ Actions
│
└─ Analytics
   ├─ Daily volume chart
   ├─ Success rate trends
   ├─ Network adoption
   └─ Revenue impact
```

---

## 📡 API Reference

### Verify TON Payment

```typescript
POST /api/miniapp/payments/verify-ton
Content-Type: application/json

Request:
{
  "txHash": "0x8AF3E5...",
  "network": "ton"
}

Response (Success):
{
  "verified": true,
  "txHash": "0x8AF3E5...",
  "amount": 5.5,          // Amount in TON
  "amountUsd": 34.50,     // USD equivalent
  "tonPrice": 6.27,       // Price at time
  "source": "UQB...",     // Sender
  "destination": "UQB..."  // Our wallet
}

Response (Pending):
{
  "verified": false,
  "status": "pending",
  "message": "Waiting for blockchain confirmation..."
}

Response (Error):
{
  "verified": false,
  "error": "Transaction not found",
  "code": "TX_NOT_FOUND"
}
```

### Process TON Payment

```typescript
POST /api/miniapp/payments/process-ton
Content-Type: application/json
Authorization: Bearer {user_jwt_token}

Request:
{
  "txHash": "0x8AF3E5...",
  "amountUsd": 34.50,
  "amountTon": 5.5,
  "tonPrice": 6.27
}

Response (Success):
{
  "success": true,
  "paymentId": "payment-abc123",
  "newBalance": 1034.50,
  "amountUsd": 34.50
}

Response (Error):
{
  "success": false,
  "error": "User not found",
  "code": "USER_NOT_FOUND"
}
```

---

## 🧪 Testing

### Manual Testing Flow

#### 1. Test with Testnet

```bash
# Set testnet in .env.local
TON_NETWORK=testnet
TONCENTER_API_URL=https://testnet-tonapi.io/

# Get testnet TON coins
# Visit: https://testnet-faucet.ton.org
# Enter testnet wallet address
```

#### 2. Test Payment

```
1. Go to MiniApp → Add Funds
2. Select "TON Wallet"
3. Enter amount: $10
4. Connect wallet (testnet)
5. Confirm payment
6. Wait 30-60 seconds
7. Verify balance updated in database
```

#### 3. Verify Database Records

```sql
-- Check crypto payment
SELECT * FROM crypto_payments 
WHERE network = 'ton' 
ORDER BY created_at DESC 
LIMIT 1;

-- Check transaction audit
SELECT * FROM transactions 
WHERE metadata->>'gateway' = 'crypto' 
ORDER BY created_at DESC 
LIMIT 1;

-- Check user balance
SELECT id, telegram_id, balance, total_spent_usd 
FROM users 
WHERE id = 'user-id' 
LIMIT 1;
```

### Automated Testing

```bash
# Run tests
npm test

# Check specific tests
npm test -- crypto

# View coverage
npm test -- --coverage
```

---

## 🔒 Security Considerations

### Private Key Management
✅ Private keys never touch server
✅ TonConnect handles client-side signing
✅ Keys stored only in user's wallet

### Transaction Verification
✅ Server queries blockchain directly
✅ Don't trust client transaction data
✅ Verify finality before crediting

### Idempotency
✅ Check transaction hash before processing
✅ Prevent duplicate charges
✅ Atomic database operations

### Authorization
✅ Validate JWT token
✅ Check user ownership
✅ Verify authorization header on edge function

### Audit Logging
✅ All transactions recorded
✅ Immutable transaction records
✅ Complete action audit trail

---

## 📊 Monitoring

### SQL Queries for Monitoring

#### Success Rate
```sql
SELECT 
  DATE(created_at) date,
  COUNT(*) total,
  COUNT(CASE WHEN status='confirmed' THEN 1 END) successful,
  ROUND(100.0 * COUNT(CASE WHEN status='confirmed' THEN 1 END) / COUNT(*), 1) success_rate
FROM crypto_payments
WHERE created_at > NOW() - INTERVAL 24 HOUR
GROUP BY DATE(created_at);
```

#### Average Processing Time
```sql
SELECT 
  ROUND(AVG(EXTRACT(EPOCH FROM (verified_at - created_at)))) avg_seconds,
  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (verified_at - created_at))) p95
FROM crypto_payments
WHERE status = 'confirmed'
AND created_at > NOW() - INTERVAL 24 HOUR;
```

#### Volume by Network
```sql
SELECT 
  network,
  COUNT(*) num_payments,
  SUM(amount_usd) total_volume_usd,
  AVG(amount_usd) avg_payment_usd
FROM crypto_payments
WHERE status = 'confirmed'
AND created_at > NOW() - INTERVAL 7 DAY
GROUP BY network;
```

---

## 🚀 Deployment

### Production Setup

```bash
# 1. Configure environment
cp .env.ton.example .env.local
# Fill in:
# - TON_WALLET_ADDRESS
# - TONCENTER_API_KEY
# - NEXT_PUBLIC_TON_CONNECT_MANIFEST

# 2. Install dependencies
npm install @tonconnect/ui @ton/ton @ton/crypto

# 3. Deploy edge function
supabase functions deploy process_ton_payment

# 4. Run database migration
supabase db push

# 5. Deploy to production
npm run build
npm run start
```

---

## 📞 Troubleshooting

### Wallet Won't Connect

**Symptoms**: TonConnect UI not showing, wallet selection failing

**Solutions**:
- Verify `NEXT_PUBLIC_TON_CONNECT_MANIFEST` points to valid URL
- Check manifest file is publicly accessible
- Try different wallet (Tonkeeper, Tangem, TonHub)
- Check browser console for errors

### Payment Not Verifying

**Symptoms**: Stuck on "Verifying..." after 2+ minutes

**Solutions**:
- Verify transaction in explorer: https://tonviewer.com/{txHash}
- Check Toncenter API key is valid
- Verify blockchain network matches (mainnet/testnet)
- Check edge function logs

### Balance Not Updating

**Symptoms**: Payment verified but balance unchanged

**Solutions**:
- Verify edge function is deployed
- Check edge function logs for errors
- Verify database has transactions table
- Check user permissions in database

---

## 🔄 Adding More Networks

See [MULTI_NETWORK_GUIDE.md](../ton-payments/MULTI_NETWORK_GUIDE.md) for:
- Ethereum integration
- Polygon support
- BSC (Binance Smart Chain)
- Solana integration

---

## 📚 Related Documentation

- [TON_QUICK_START.md](./TON_QUICK_START.md) - Quick setup guide
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System design details
- [MULTI_NETWORK_GUIDE.md](./MULTI_NETWORK_GUIDE.md) - Adding new networks
- [TON_INTEGRATION_GUIDE.md](./TON_INTEGRATION_GUIDE.md) - Developer guide

---

**Status**: ✅ Complete Implementation

All components (database, backend, frontend, bot, admin) are fully implemented and ready for production.
