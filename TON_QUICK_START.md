# TON Payment Quick Setup Checklist

## ✅ Pre-Integration Checklist

- [ ] TON Wallet created (recommended: Tonkeeper)
- [ ] Toncenter API key obtained from https://toncenter.com/api
- [ ] MiniApp URL ready
- [ ] TonConnect manifest domain available

## ✅ Configuration

Add to `.env.local`:
```
TON_WALLET_ADDRESS=UQB_YOUR_ADDRESS_HERE
TONCENTER_API_KEY=YOUR_API_KEY_HERE
NEXT_PUBLIC_TON_CONNECT_MANIFEST=https://YOUR_DOMAIN.com/tonconnect-manifest.json
NEXT_PUBLIC_TON_WALLET_ADDRESS=UQB_YOUR_ADDRESS_HERE
BOT_INTERNAL_KEY=your_bot_key_min_32_chars
```

## ✅ Files Created

```
✓ src/lib/ton/useTonWallet.ts                          # TonConnect hook
✓ src/app/api/miniapp/payments/verify-ton/route.ts     # Verification API
✓ src/app/api/miniapp/payments/process-ton/route.ts    # Payment processor
✓ supabase/functions/process_ton_payment/index.ts      # Edge function
✓ src/lib/wallet/adapter.ts                            # Multi-network adapter
✓ src/features/miniapp/components/TonPaymentComponent.tsx  # UI Component
✓ AccountTab.tsx (updated)                             # Integrated TON
✓ TON_INTEGRATION_GUIDE.md                             # Full documentation
```

## ✅ Installation

```bash
# 1. Install dependencies
npm install @tonconnect/ui @ton/ton @ton/crypto ton-core

# 2. Create tonconnect-manifest.json in public/
# (See guide for template)

# 3. Deploy edge function
supabase functions deploy process_ton_payment

# 4. Update database settings
# INSERT INTO settings (key, value) VALUES ('ton_config', ...)

# 5. Deploy and test
npm run dev
```

## ✅ Flow Overview

```
User → "Add Funds" → Select TON → Connect Wallet
  ↓
User → Enter Amount → "Send TON" → Confirm in Wallet
  ↓
Backend → Verify with Toncenter → Poll until confirmed
  ↓
Success → Credit Balance → Show to User
```

## ✅ Key Features

✓ TonConnect UI integration (Tonkeeper, Tangem, etc.)
✓ Real-time transaction verification (Toncenter API)
✓ Automatic price conversion (TON → USD)
✓ Fallback to deep links if embedded wallet unavailable
✓ Polling with exponential backoff (max 2 minutes)
✓ Idempotency protection (no double-crediting)
✓ Audit logging for all transactions
✓ Multi-network ready (TON, Ethereum, Solana)
✓ Coexists with existing Heleket gateway

## ✅ Testing Endpoints

**Verify Transaction:**
```
POST /api/miniapp/payments/verify-ton
Body: { "txHash": "..." }
Response: { "verified": true, "amountUsd": 50.00, ... }
```

**Process Payment:**
```
POST /api/miniapp/payments/process-ton
Body: { "txHash": "...", "amountUsd": 50.00, "amountTon": 10, "tonPrice": 5 }
Response: { "success": true, "newBalance": 150.00 }
```

## ✅ Environment Variables Reference

| Variable | Example | Purpose |
|----------|---------|---------|
| TON_WALLET_ADDRESS | UQB_... | Where payments are received |
| TONCENTER_API_KEY | eyJ0... | API for verification |
| NEXT_PUBLIC_TON_WALLET_ADDRESS | UQB_... | Client-side wallet (public) |
| NEXT_PUBLIC_TON_CONNECT_MANIFEST | https://... | TonConnect config |
| BOT_INTERNAL_KEY | min_32_chars | Backend authorization |

## ✅ Wallets Supported

✓ Tonkeeper (Recommended)
✓ Tangem
✓ TonHub
✓ TonSpace
✓ Any wallet supporting TonConnect 2.0

## ✅ Network Support (Current & Future)

- **TON** ✓ (Complete)
- **Ethereum** (Ready for implementation)
- **Solana** (Ready for implementation)  
- **Polygon** (Ready for implementation)
- **BSC** (Ready for implementation)

## ✅ Monitoring

Check edge function logs:
```bash
supabase functions logs process_ton_payment --limit 100
```

Check payment transactions:
```sql
SELECT * FROM transactions 
WHERE metadata->>'gateway' = 'ton' 
ORDER BY created_at DESC LIMIT 20;
```

## ✅ Troubleshooting Commands

```bash
# Verify Toncenter API
curl -X GET "https://tonapi.io/v2/wallet?account=UQB_YOUR_ADDRESS" \
  -H "Authorization: Bearer YOUR_API_KEY"

# Check transaction on testnet
https://testnet.tonviewer.com/UQB_YOUR_ADDRESS

# Mainnet explorer
https://tonviewer.com/UQB_YOUR_ADDRESS
```

## Next Steps

1. ✏️ Fill in your wallet and API keys
2. 🧪 Test on testnet first
3. 🚀 Deploy to production
4. 📊 Monitor transactions
5. 🔧 Implement other networks as needed
6. 📱 Promote TON payments to users
