# TON Payment Integration Guide for BoostPilot

## Overview
This guide walks you through setting up TON wallet payments directly inside your BoostPilot Telegram MiniApp. Users can pay with TON inside Telegram without leaving the app.

## Architecture

```
User → MiniApp (TonConnect) → Wallet Connection
  ↓
User Sends Payment → TonConnect Transaction → Blockchain
  ↓
Backend Verifies → Toncenter API → Check Confirmation
  ↓
Backend Credits → Edge Function → User Balance Updated
  ↓
Real-time Status → MiniApp Shows Success/Failure
```

## Step 1: Configure Environment Variables

Add these to your `.env.local`:

```bash
# TON Wallet Configuration
TON_WALLET_ADDRESS="UQB_YOUR_WALLET_ADDRESS_HERE" # Your receiving wallet
TONCENTER_API_KEY="YOUR_TONCENTER_API_KEY"         # From api.toncenter.com
NEXT_PUBLIC_TON_CONNECT_MANIFEST="https://YOUR_DOMAIN.com/tonconnect-manifest.json"
NEXT_PUBLIC_TON_WALLET_ADDRESS="UQB_YOUR_WALLET_ADDRESS_HERE"
```

## Step 2: Create TonConnect Manifest

Create `public/tonconnect-manifest.json`:

```json
{
  "url": "https://YOUR_MINIAPP_URL",
  "name": "BoostPilot",
  "description": "Social Media Marketing Platform with Crypto Payments",
  "termsOfUseUrl": "https://YOUR_DOMAIN.com/terms",
  "privacyPolicyUrl": "https://YOUR_DOMAIN.com/privacy",
  "icons": [
    "https://YOUR_DOMAIN.com/icon-192.png",
    "https://YOUR_DOMAIN.com/icon-1024.png"
  ]
}
```

## Step 3: Install Dependencies

```bash
npm install @tonconnect/ui @ton/ton @ton/crypto ton-core
# or
yarn add @tonconnect/ui @ton/ton @ton/crypto ton-core
```

## Step 4: Set Up Toncenter API Key

1. Go to https://toncenter.com/api
2. Sign up and get your free API key
3. Add it to `.env.local` as `TONCENTER_API_KEY`

## Step 5: Deploy Edge Function

```bash
supabase functions deploy process_ton_payment
```

## Step 6: Update Supabase Settings Table

Insert or update a row in the `settings` table:

```sql
INSERT INTO settings (key, value) VALUES ('ton_config', '{
  "enabled": true,
  "wallet": "UQB_YOUR_WALLET_ADDRESS_HERE",
  "name": "TON Wallet",
  "description": "Pay with TON inside Telegram",
  "network": "mainnet",
  "allowed_currencies": ["TON"]
}'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
```

## How It Works

### 1. Wallet Connection Flow

```typescript
// Client initiates connection
const wallet = useTonWallet();

// Connect button clicked
await wallet.connect();
// → User selects Tonkeeper/Tangem/other wallet
// → Wallet returns address
// → Component shows connected state
```

### 2. Payment Flow

```
1. User enters amount (e.g., $50)
2. System calculates TON needed (based on price)
3. User clicks "Send TON"
4. TonConnect opens wallet → User confirms
5. Transaction sent to blockchain
6. Backend polls Toncenter API for confirmation
7. Once confirmed → Credit balance
8. Show success message
```

### 3. Transaction Verification

**Endpoint**: `POST /api/miniapp/payments/verify-ton`

The backend:
- Queries Toncenter API for transaction details
- Verifies payment was sent to your wallet
- Checks transaction is finalized (not in mempool)
- Converts TON → USD using current price
- Returns verification result

**Request**:
```json
{
  "txHash": "transaction_hash_from_tonclient"
}
```

**Response**:
```json
{
  "verified": true,
  "txHash": "abc123...",
  "amount": 10.5,
  "amountUsd": 52.50,
  "tonPrice": 5.00,
  "source": "EQB...",
  "destination": "UQB..."
}
```

### 4. Payment Processing

**Edge Function**: `process_ton_payment`

After verification, this function:
- Checks for idempotency (prevents double-crediting)
- Adds USD to user's balance
- Records transaction in DB
- Logs audit trail
- Returns new balance

## Code Snippets

### Connecting Wallet

```typescript
import { useTonWallet } from '@/lib/ton/useTonWallet';

export function MyComponent() {
  const wallet = useTonWallet();

  const handleConnect = async () => {
    try {
      await wallet.connect();
      console.log('Connected:', wallet.address);
    } catch (error) {
      console.error('Connection failed:', error);
    }
  };

  if (wallet.isLoading) return <div>Loading wallet...</div>;

  if (!wallet.isConnected) {
    return (
      <button onClick={handleConnect}>
        Connect TON Wallet
      </button>
    );
  }

  return <div>Connected: {wallet.address}</div>;
}
```

### Sending Payment

```typescript
const handlePayment = async () => {
  try {
    const recipientAddress = process.env.NEXT_PUBLIC_TON_WALLET_ADDRESS;
    
    // Recipient address in nanotons
    const amountNanotons = '5000000000'; // 5 TON
    
    const transaction = {
      destination: recipientAddress,
      amount: amountNanotons,
      body: undefined
    };
    
    const result = await wallet.sendTransaction(transaction);
    console.log('Transaction sent:', result);
    
    // Verify transaction
    verifyTransaction(result);
  } catch (error) {
    console.error('Payment failed:', error);
  }
};
```

### Verifying Transaction

```typescript
const verifyTransaction = async (txHash: string) => {
  const maxAttempts = 24;
  let attempts = 0;

  const poll = async () => {
    try {
      const response = await fetch('/api/miniapp/payments/verify-ton', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ txHash })
      });

      const data = await response.json();

      if (data.verified) {
        console.log('Payment verified:', data);
        // Credit balance
        await creditBalance(data.amountUsd);
        return;
      }

      // Retry with exponential backoff
      attempts++;
      if (attempts < maxAttempts) {
        const delay = Math.min(2000 * Math.pow(1.5, attempts), 30000);
        setTimeout(poll, delay);
      } else {
        console.error('Verification timeout');
      }
    } catch (error) {
      console.error('Verification error:', error);
      attempts++;
      if (attempts < maxAttempts) {
        setTimeout(poll, 5000);
      }
    }
  };

  poll();
};
```

### Handling Fallback to Deep Link

```typescript
// If TonConnect not available in browser
const openDeepLink = (amount: number) => {
  const recipientAddress = process.env.NEXT_PUBLIC_TON_WALLET_ADDRESS;
  const nanotons = Math.floor(amount * 1e9);
  
  // Tonkeeper deep link
  const link = `https://tonkeeper.com/transfer/${recipientAddress}?amount=${nanotons}&text=BoostPilot%20Deposit`;
  
  window.open(link, '_blank');
};
```

## Supporting Multiple Blockchains (Future)

The system is designed to support multiple networks:

```typescript
// Support for Ethereum, Solana, etc.
const adapter = WalletAdapterFactory.createAdapter('ethereum');
// or
const adapter = WalletAdapterFactory.createAdapter('solana');
```

Each network has verification via:
- Ethereum: `/api/miniapp/payments/verify-ethereum`
- Solana: `/api/miniapp/payments/verify-solana`
- BSC/Polygon: Same as Ethereum with chain ID check

## Testing

### Test Payment on Testnet

1. Set `NEXT_PUBLIC_TON_CONNECT_MANIFEST` to testnet version
2. Update `TON_WALLET_ADDRESS` to testnet address
3. Use testnet Toncenter API
4. Testnet faucet: https://testnet-faucet.ton.org

### Local Testing

```bash
# Start your MiniApp
npm run dev

# Open Telegram → Settings → BoostPilot MiniApp
# Click "Add Funds" → "TON Wallet"
# Connect wallet → Send test payment
```

## Troubleshooting

### Wallet not connecting
- Check `NEXT_PUBLIC_TON_CONNECT_MANIFEST` is valid
- Ensure Tonkeeper is installed on device
- Check browser console for errors

### Transaction not verifying
- Check Toncenter API key is valid
- Verify `TON_WALLET_ADDRESS` is correct
- Check transaction was finalized (not in mempool)

### Balance not updating
- Check edge function deployment: `supabase functions list`
- Verify `BOT_INTERNAL_KEY` is set correctly
- Check Supabase logs: `supabase functions logs process_ton_payment`

## Security Considerations

1. **Never expose private keys** - TonConnect handles this
2. **Verify transactions on backend** - Don't trust client signatures
3. **Use Toncenter API** - More reliable than public RPC
4. **Implement rate limiting** - Prevent abuse
5. **Log all transactions** - For audit trail
6. **Use idempotency keys** - Prevent double-crediting

## Next Steps

1. Fill in your actual wallet address and API keys
2. Deploy edge function
3. Test on testnet first
4. Monitor transaction times and adjust polling
5. Add support for other networks (Ethereum, Solana)
6. Set up monitoring/alerts for failed payments
