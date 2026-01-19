# Gateway & Network Admin Control System

## Overview

The admin control system allows you to dynamically manage payment gateways and networks:

- ✅ **Enable/Disable Networks**: Show only TON and Heleket if you want
- ✅ **Set Per-Network Fees**: 2% for Ethereum, 0.5% for TON, 1.5% for Solana
- ✅ **Control Gateway Visibility**: Hide networks from users while keeping them in database
- ✅ **Daily/Monthly Limits**: Prevent excessive volume from single gateway
- ✅ **Audit Logging**: Track all admin changes for compliance
- ✅ **Quick Presets**: Apply common configurations with one click
- ✅ **Real-time Stats**: Monitor transaction volume per gateway

## Database Schema

### Tables

#### `payment_gateways`
Core table for managing payment methods:

```sql
- id: UUID (primary key)
- name: enum (heleket, ton, ethereum, polygon, bsc, solana)
- display_name: varchar (user-facing name)
- status: enum (enabled, disabled, maintenance, beta)
- enabled: boolean (quick toggle)
- fee_percentage: decimal (0-100%)
- fixed_fee_cents: int (fixed fee in cents)
- min_transaction_cents: int (minimum amount)
- max_transaction_cents: int (maximum amount)
- markup_percentage: decimal (for FX conversion)
- gateway_config: jsonb (network-specific settings)
- show_in_ui: boolean (display in frontend)
- display_order: int (ordering for UI)
```

#### `gateway_limits`
Rate limiting and volume controls:

```sql
- gateway_id: UUID (references payment_gateways)
- daily_limit_cents: int ($1M/day default)
- monthly_limit_cents: int ($10M/month default)
- transaction_limit_cents: int ($10K max transaction)
- max_transactions_per_hour: int
- max_transactions_per_day: int
```

#### `gateway_daily_stats`
Daily monitoring and tracking:

```sql
- gateway_id: UUID
- date: date
- transaction_count: int
- total_volume_cents: int
- failed_count: int
- avg_processing_time_ms: int
```

#### `gateway_audit_log`
Complete audit trail for compliance:

```sql
- admin_id: UUID (who made change)
- gateway_id: UUID (what changed)
- action: varchar (enable, disable, fee_change, etc)
- previous_values: jsonb (before state)
- new_values: jsonb (after state)
- reason: text (why it changed)
- created_at: timestamp
```

## Default Configuration

When the migration runs, gateways are initialized as:

| Gateway | Status | Enabled | Fee | Max Daily |
|---------|--------|---------|-----|-----------|
| Heleket | enabled | ✅ | 1.5% | $1M |
| TON | enabled | ✅ | 0.5% | $1M |
| Ethereum | disabled | ❌ | 0.5% | $1M |
| Polygon | disabled | ❌ | 0.5% | $1M |
| BSC | disabled | ❌ | 0.5% | $1M |
| Solana | disabled | ❌ | 0.5% | $1M |

## Admin API Endpoints

### Get Gateway Status
```typescript
import { getGatewayStatus } from '@/features/gateways/actions';

const result = await getGatewayStatus();
// Returns all gateways with today's stats
```

**Response:**
```json
{
  "success": true,
  "gateways": [
    {
      "id": "uuid",
      "name": "ton",
      "display_name": "TON Wallet",
      "enabled": true,
      "fee_percentage": 0.5,
      "status": "enabled",
      "today_transactions": 42,
      "today_volume_usd": 15000,
      "today_failed": 2
    }
  ]
}
```

### Toggle Gateway
```typescript
// Enable/disable a gateway
const result = await toggleGateway(gatewayId, true);
// { success: true, gateway: {...} }
```

### Update Fees
```typescript
const result = await updateGatewayFees(
  gatewayId,
  feePercentage,    // 0-100
  fixedFeeCents,    // optional, e.g., 50 = $0.50
  reason            // "Maintenance reduction" (logged)
);
```

### Update Limits
```typescript
const result = await updateGatewayLimits(gatewayId, {
  dailyLimitCents: 1000000,        // $10,000
  monthlyLimitCents: 10000000,     // $100,000
  transactionLimitCents: 500000,   // $5,000 max per tx
  maxTransactionsPerHour: 100,
  maxTransactionsPerDay: 1000,
});
```

### Apply Presets
```typescript
// Quick configuration with one call
const result = await setupGatewayPreset('heleket-ton');

// Available presets:
// - 'heleket-only': Only fiat deposits
// - 'ton-only': Only TON crypto
// - 'heleket-ton': Fiat + TON (recommended)
// - 'standard': Heleket + TON + Ethereum + Polygon
// - 'crypto-all': All 5 crypto networks
```

### Get Audit Log
```typescript
const result = await getGatewayAuditLog(
  gatewayId,    // optional, filter by gateway
  50            // limit results
);

// Shows all admin changes with timestamps and reasons
```

### Get Daily Statistics
```typescript
const result = await getGatewayDailyStats(
  gatewayId,    // optional
  30            // days to retrieve
);

// Shows daily volume, transaction count, failed txs
```

### Check Gateway for User
```typescript
// Frontend: check if user can access gateway
const canAccess = await canUserAccessGateway(gatewayId);
if (canAccess) {
  // Show gateway in payment options
}
```

### Get Active Gateways for Users
```typescript
// Frontend: get list of gateways to show to users
const result = await getActiveGatewaysForUser();
// Returns only: enabled=true AND show_in_ui=true
```

## Edge Function: Check Gateway Availability

Before processing a payment, the frontend should check if the gateway can accept it:

```typescript
// POST /functions/v1/check_gateway
const response = await fetch(
  `${SUPABASE_URL}/functions/v1/check_gateway`,
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      gatewayId: 'ton-gateway-id',
      amountCents: 10000, // $100
    }),
  }
);

const result = await response.json();
// {
//   success: true,
//   enabled: true,
//   canProcess: true,
//   fee: {
//     percentage: 0.5,
//     fixed: 0,
//     total: 50  // cents ($0.50)
//   },
//   limits: {
//     minCents: 100,
//     maxCents: 1000000,
//     dailyLimitCents: 100000000
//   }
// }
```

## Frontend Integration

### Show Only Enabled Gateways
```typescript
'use client';
import { getActiveGatewaysForUser } from '@/features/gateways/actions';

export function PaymentGatewaySelector() {
  const [gateways, setGateways] = useState([]);

  useEffect(() => {
    getActiveGatewaysForUser().then(result => {
      if (result.success) {
        setGateways(result.gateways);
      }
    });
  }, []);

  return (
    <div>
      {gateways.map(gateway => (
        <button key={gateway.id}>
          {gateway.display_name}
          <span className="badge">{gateway.fee_percentage}% fee</span>
        </button>
      ))}
    </div>
  );
}
```

### Display Fee Calculation
```typescript
export function PaymentPreview({ amount, gatewayId }) {
  const [fee, setFee] = useState(0);

  useEffect(() => {
    checkGatewayAvailability(gatewayId, amount * 100).then(result => {
      if (result.canProcess) {
        setFee(result.fee.total);
      }
    });
  }, [amount, gatewayId]);

  return (
    <div>
      <div>Amount: ${amount.toFixed(2)}</div>
      <div>Fee: ${(fee / 100).toFixed(2)} ({feePercent}%)</div>
      <div className="total">Total: ${((amount * 100 + fee) / 100).toFixed(2)}</div>
    </div>
  );
}
```

## Admin Dashboard Usage

### 1. View All Gateways
The dashboard shows all gateways with:
- Current status (enabled/disabled/maintenance)
- Today's transaction volume
- Today's transaction count
- Failed transactions (if any)
- Current fees

### 2. Quick Enable/Disable
Toggle any gateway on/off with a switch. Changes take effect immediately for users.

### 3. Edit Fees Per Gateway
Click "Edit" on fee column to set custom fee:
- **Heleket**: 1.5% + $0.50 fixed (to cover bank fees)
- **TON**: 0.5% (very cheap, encourage adoption)
- **Ethereum**: 1% (covers gas on mainnet)
- **Polygon**: 0.5% (cheap alternative)
- **Solana**: 0.25% (ultra-cheap)

### 4. Apply Presets
For common scenarios:
- **New Platform**: Use "heleket-only" initially, then expand
- **Growth Phase**: Use "heleket-ton" to diversify
- **Full Launch**: Use "standard" (fiat + top 2 crypto)
- **Crypto Focus**: Use "crypto-all" for max options

### 5. Monitor Daily Stats
See real-time volume:
- Which gateways are most used
- Where volume is coming from
- Failed transaction patterns
- Alerts if daily limit approached

## Payment Processing Flow with Admin Control

```
User selects payment gateway
        ↓
Frontend calls: GET /api/active-gateways
        ↓
Returns only: enabled=true AND show_in_ui=true
        ↓
User enters amount
        ↓
Frontend calls: POST /functions/v1/check_gateway
  { gatewayId, amountCents }
        ↓
Function checks:
  - Is gateway enabled?
  - Min/max amount OK?
  - Within daily limit?
  - Within monthly limit?
        ↓
Returns: { canProcess: true/false, fee: {}, limits: {} }
        ↓
If canProcess=true:
  - Show fee to user
  - Allow payment
  - Apply fee during processing
        ↓
Process payment with admin-set fees
        ↓
Update gateway_daily_stats
```

## Use Cases

### Scenario 1: Launch with Heleket Only
```typescript
await setupGatewayPreset('heleket-only');
// Users see only bank transfer option
// As you grow, enable TON
```

### Scenario 2: Maintenance on One Network
```typescript
// Ethereum is being attacked, disable it temporarily
await updateGatewayStatus(ethereumId, 'maintenance', 'DDoS mitigation');
// Users won't see Ethereum, but other networks work
// After 2 hours: await updateGatewayStatus(ethereumId, 'enabled');
```

### Scenario 3: Promotional Fee Reduction
```typescript
// Reduce Solana fees for 24 hours to promote adoption
await updateGatewayFees(solanaId, 0.1, null, 'Solana promotion - 24h');
// Later: await updateGatewayFees(solanaId, 0.5, null, 'Promotion ended');
```

### Scenario 4: Emergency Rate Limiting
```typescript
// BSC volume spike detected, temporarily reduce limit
await updateGatewayLimits(bscId, {
  dailyLimitCents: 100000, // Reduce from $1M to $1K
  transactionLimitCents: 10000, // $100 max
});
```

## Security & Compliance

1. **RLS Policies**: Only admins can modify gateways
2. **Audit Logging**: Every change logged with admin ID and timestamp
3. **Immutable Logs**: Gateway audit logs cannot be deleted
4. **Role-Based Access**: `gateway-management` permission required
5. **Change Tracking**: Previous and new values stored for each change

## Monitoring & Alerts

Track these metrics:
- Daily volume per gateway
- Transaction success rate
- Failed transaction count
- Transaction latency
- Approaching daily limits

## Deployment Checklist

- [ ] Run migration: `supabase migration up`
- [ ] Deploy edge functions: `supabase functions deploy check_gateway`
- [ ] Update frontend to use `getActiveGatewaysForUser()`
- [ ] Add GatewayManagementPanel to admin dashboard
- [ ] Test: Enable/disable each network
- [ ] Test: Apply presets
- [ ] Test: Verify users see only enabled networks
- [ ] Test: Fees calculated correctly
- [ ] Monitor: Check daily stats and audit logs

## Troubleshooting

**Issue**: Users don't see any gateways
- ✅ Check: `enabled = true` AND `show_in_ui = true`
- ✅ Check: `status = 'enabled'` (not 'disabled' or 'maintenance')
- ✅ Check: Daily limit not exceeded

**Issue**: Fee not applied
- ✅ Check: Edge function is deployed
- ✅ Check: `fee_percentage` set correctly
- ✅ Check: Payment processing calls fee function

**Issue**: Can't toggle gateway
- ✅ Check: Admin role assigned
- ✅ Check: User has `gateway-management` permission
- ✅ Check: No RLS policy blocking write

## Next Steps

1. Review and test all admin actions
2. Add email notifications for limit alerts
3. Add webhook for gateway status changes
4. Create metrics dashboard showing gateway performance
5. Add A/B testing for different fee structures
