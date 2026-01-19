# Admin Control Scenarios & Examples

Real-world examples of how to use the gateway admin system.

## Scenario 1: Launch Week (Fiat Only)

You're launching BoostPilot. Start safe with just bank transfers.

```typescript
import { setupGatewayPreset } from '@/features/gateways/actions';

// Apply preset
await setupGatewayPreset('heleket-only');

// Result:
// ✅ Users see: "Bank Transfer (Heleket)"
// ❌ Hidden: TON, Ethereum, Polygon, BSC, Solana
```

**Timeline:**
- **Day 1-7**: Monitor Heleket volume, ensure no payment failures
- **Day 8**: If stable, enable TON

## Scenario 2: Add Crypto Support

After a week, you want to add TON as backup payment method.

```typescript
import { setupGatewayPreset } from '@/features/gateways/actions';

// Enable TON alongside Heleket
await setupGatewayPreset('heleket-ton');

// Result:
// ✅ Users see:
//   - "Bank Transfer (Heleket)" - 1.5% fee
//   - "TON Wallet" - 0.5% fee (encourage adoption)
```

**User sees:**
```
Choose payment method:

[Bank Transfer (Heleket)    1.5% fee]
[TON Wallet                 0.5% fee]

Amount: $100
Fee: $1.50 (Bank) or $0.50 (TON)
```

## Scenario 3: Promotional Fee Reduction

It's Black Friday. Reduce fees to increase volume.

```typescript
import { updateGatewayFees } from '@/features/gateways/actions';

// Drop TON fees to 0% (free crypto payments!)
await updateGatewayFees(tonGatewayId, 0, null, 'Black Friday - Free TON payments');

// Reduce Heleket from 1.5% to 0.9%
await updateGatewayFees(heleketGatewayId, 0.9, null, 'Black Friday discount');

// After 24 hours:
await updateGatewayFees(tonGatewayId, 0.5, null, 'Normal rate restored');
await updateGatewayFees(heleketGatewayId, 1.5, null, 'Normal rate restored');
```

**Impact:**
- Increases conversions by showing lower fees
- All 24 customers who paid save $12
- After promotion: Revenue returns to normal

## Scenario 4: Network Maintenance

Ethereum is experiencing network congestion. Temporarily disable it.

```typescript
import { updateGatewayStatus } from '@/features/gateways/actions';

// Ethereum experiencing issues
await updateGatewayStatus(
  ethereumGatewayId,
  'maintenance',
  'High gas fees detected - temporarily disabling'
);

// User now sees:
// ✅ Bank Transfer (works)
// ✅ TON Wallet (works)
// ❌ Ethereum (showing "Gateway in maintenance")

// After 2 hours when gas fees normalize:
await updateGatewayStatus(ethereumGatewayId, 'enabled');
```

## Scenario 5: Security Incident

There's suspicious activity on Polygon. Temporarily limit transactions.

```typescript
import { updateGatewayLimits } from '@/features/gateways/actions';

// Reduce limits while investigating
await updateGatewayLimits(polygonGatewayId, {
  dailyLimitCents: 100000, // Reduce from $1M to $1K
  transactionLimitCents: 10000, // $100 max per transaction
  maxTransactionsPerHour: 10, // 10 transactions per hour max
});

// Users still see Polygon, but:
// ❌ Can't deposit more than $100 at a time
// ❌ Can't do more than 10 transactions per hour

// After security audit passes:
await updateGatewayLimits(polygonGatewayId, {
  dailyLimitCents: 100000000, // Back to $1M
  transactionLimitCents: 1000000, // $10K normal
  maxTransactionsPerHour: 100,
});
```

## Scenario 6: Global Expansion

You're expanding to 5 countries. Enable all payment options.

```typescript
import { setupGatewayPreset } from '@/features/gateways/actions';

// Enable all crypto networks
await setupGatewayPreset('crypto-all');

// Users now see 5 options:
// ✅ TON (Telegram native - best for TG users)
// ✅ Ethereum (Most recognized - big market)
// ✅ Polygon (Cheap alternative - emerging markets)
// ✅ BSC (Large community - Asia)
// ✅ Solana (Ultra-fast - best UX)
// ❌ Heleket (Fiat option moved to separate tab)
```

**Fee strategy:**
```typescript
import { updateGatewayFees } from '@/features/gateways/actions';

// TON: 0.25% (lowest - encourage adoption)
await updateGatewayFees(tonId, 0.25);

// Ethereum: 1.5% (covers gas, higher complexity)
await updateGatewayFees(ethereumId, 1.5);

// Polygon: 0.5% (middle ground)
await updateGatewayFees(polygonId, 0.5);

// BSC: 0.75%
await updateGatewayFees(bscId, 0.75);

// Solana: 0.25% (ultra-cheap, compete)
await updateGatewayFees(solanaId, 0.25);
```

**User sees:**
```
Choose payment method:

[TON Wallet                 0.25% fee] ← Best price
[Solana                     0.25% fee] ← Best price
[Polygon (MATIC)            0.50% fee] ← Good option
[Binance Smart Chain        0.75% fee] ← OK
[Ethereum                   1.50% fee] ← Premium
```

## Scenario 7: Monitor Volume Surge

Volume spikes to $10K/day on Solana. Are you prepared?

```typescript
import { getGatewayDailyStats } from '@/features/gateways/actions';

// Check Solana volume last 7 days
const stats = await getGatewayDailyStats(solanaGatewayId, 7);

// Response:
// {
//   "2024-01-20": { volume: $1500, transactions: 25 },
//   "2024-01-21": { volume: $2300, transactions: 38 },
//   "2024-01-22": { volume: $10500, transactions: 175 }, ← SPIKE!
// }

// Investigate & decide:
// Option A: Celebrate! Volume is great
// Option B: Reduce fees to maintain growth
// Option C: Increase fees since demand is high
// Option D: Implement batching if processing slow

// Monitor limits not hit:
if (stats.today.volume > 50000000) { // $500K
  console.warn('Daily limit approaching!');
  // Could reduce limit or add alerts
}
```

## Scenario 8: A/B Testing Fees

Test different fee structures to find optimal revenue.

```typescript
import { updateGatewayFees } from '@/features/gateways/actions';

// Week 1: High fee to test price sensitivity
await updateGatewayFees(polygonId, 1.5, null, 'A/B test - high fee');
// Result: 50 transactions, $2,000 volume

// Week 2: Low fee to test volume response
await updateGatewayFees(polygonId, 0.25, null, 'A/B test - low fee');
// Result: 200 transactions, $3,000 volume
// Better: More volume + more transactions = better user experience

// Winner: Keep low fee (0.25%)
await updateGatewayFees(polygonId, 0.25, null, 'Winner - maintains volume');
```

## Scenario 9: Audit Trail for Compliance

Regulator asks: "Who changed Heleket fees and when?"

```typescript
import { getGatewayAuditLog } from '@/features/gateways/actions';

// Get all Heleket changes
const logs = await getGatewayAuditLog(heleketGatewayId);

// Response:
// {
//   "admin_id": "uuid-john",
//   "admin_email": "john@company.com",
//   "action": "fee_change",
//   "previous_values": { "fee_percentage": 1.0 },
//   "new_values": { "fee_percentage": 1.5 },
//   "reason": "Increase to cover bank fees",
//   "created_at": "2024-01-15T10:30:00Z"
// }

// Perfect for compliance! Shows every change with reason & timestamp.
```

## Scenario 10: Emergency: Network Down

Ethereum mainnet experiencing issues. Route to Polygon instead.

```typescript
import { updateGatewayStatus } from '@/features/gateways/actions';
import { updateGatewayFees } from '@/features/gateways/actions';

// Step 1: Disable Ethereum
await updateGatewayStatus(ethereumId, 'maintenance', 'Network issues');

// Step 2: Reduce Polygon fees to attract traffic
await updateGatewayFees(polygonId, 0.1, null, 'Ethereum alternative during outage');

// User sees:
// ✅ TON Wallet - normal fee
// ✅ Polygon (MATIC) - 0.1% fee (great deal!)
// ❌ Ethereum - "Gateway in maintenance"

// After Ethereum recovers:
await updateGatewayStatus(ethereumId, 'enabled');
await updateGatewayFees(polygonId, 0.5, null, 'Normal fee restored');
```

## Practical Dashboard Usage

### Daily Admin Checklist

```typescript
import { getGatewayStatus } from '@/features/gateways/actions';

// 9 AM - Check dashboard
const gateways = await getGatewayStatus();

// View each gateway:
// ✅ Heleket: 1200 txs, $18K, 2 failed
// ✅ TON: 3400 txs, $22K, 0 failed
// ✅ Ethereum: 450 txs, $8.5K, 5 failed (investigate!)
// ✅ Polygon: 890 txs, $12K, 0 failed
// ❌ Solana: disabled

// Check alerts:
// ⚠️ Ethereum failure rate = 1.1% (normal ~0.3%)
//   → Action: Check network, reduce limits if needed

// Check volume:
// 📊 TON leading at 37% of volume
//   → Action: Could reduce fee more to increase share
```

## Integration with Payment Processing

When a user pays with TON, fees are applied automatically:

```typescript
// User clicks: "Pay $100 with TON"
// 1. Frontend checks gateway: GET /functions/v1/check_gateway
//    Request: { gatewayId: "ton", amountCents: 10000 }
//    Response: { canProcess: true, fee: { percentage: 0.5, total: 50 } }

// 2. User sees: "You'll pay $100.50 total"

// 3. User confirms

// 4. Backend processes payment and applies fee:
//    - User charged: $100.50
//    - Fee collected: $0.50 (goes to platform)
//    - Service given: $100 worth

// 5. Stats updated:
//    UPDATE gateway_daily_stats
//    SET transaction_count = transaction_count + 1,
//        total_volume_cents = total_volume_cents + 10050
//    WHERE gateway_id = 'ton' AND date = TODAY
```

---

**Key Takeaway:** The admin control system lets you:
1. 🎯 Launch safely (fiat only)
2. 📈 Expand gradually (add crypto as needed)
3. 🎨 Optimize fees dynamically
4. 🔒 Respond to issues instantly
5. 📊 Monitor everything in real-time
6. 📋 Maintain compliance (audit trail)
