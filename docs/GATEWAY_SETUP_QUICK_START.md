# Quick Start: Gateway Admin Control

## 🚀 Setup (5 minutes)

### Step 1: Run Migration
```bash
cd supabase
supabase migration up
# Creates all tables, views, functions, and inserts default gateways
```

### Step 2: Deploy Edge Function
```bash
supabase functions deploy check_gateway
# Deploys gateway validation function
```

### Step 3: Update Admin Dashboard
Add GatewayManagementPanel to your admin page:

```typescript
// src/app/admin/gateways/page.tsx
import { GatewayManagementPanel } from '@/components/admin/GatewayManagementPanel';

export default function GatewaysPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Payment Gateways</h1>
        <p className="text-gray-600">Manage payment methods and networks</p>
      </div>
      <GatewayManagementPanel />
    </div>
  );
}
```

### Step 4: Update User Payment Selector
Update your payment component to use active gateways only:

```typescript
'use client';
import { getActiveGatewaysForUser } from '@/features/gateways/actions';
import { useEffect, useState } from 'react';

export function PaymentSelector() {
  const [gateways, setGateways] = useState([]);

  useEffect(() => {
    getActiveGatewaysForUser().then(result => {
      if (result.success) {
        setGateways(result.gateways);
        // Only show enabled gateways
      }
    });
  }, []);

  return (
    <div className="space-y-2">
      {gateways.map(gateway => (
        <button key={gateway.name} className="w-full">
          <div className="flex justify-between">
            <span>{gateway.display_name}</span>
            <span className="text-sm text-gray-500">
              {gateway.fee_percentage.toFixed(1)}% fee
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
```

## 🎮 Admin Actions

### Enable All Crypto Networks
```typescript
import { setupGatewayPreset } from '@/features/gateways/actions';

await setupGatewayPreset('crypto-all');
// Enables: TON, Ethereum, Polygon, BSC, Solana
// Disables: Heleket
```

### Enable Only Heleket + TON
```typescript
await setupGatewayPreset('heleket-ton');
// Most common setup for new platforms
```

### Disable a Network Temporarily
```typescript
import { updateGatewayStatus } from '@/features/gateways/actions';

await updateGatewayStatus(ethereumId, 'maintenance', 'Security update');
// Users won't see Ethereum while in maintenance mode
```

### Change Fees
```typescript
import { updateGatewayFees } from '@/features/gateways/actions';

// Set Ethereum to 2% fee
await updateGatewayFees(ethereumId, 2.0, null, 'Peak hour pricing');

// Set TON to 0% (free) with $0.50 fixed fee
await updateGatewayFees(tonId, 0, 50, 'Promotional offer');
```

### Set Rate Limits
```typescript
import { updateGatewayLimits } from '@/features/gateways/actions';

await updateGatewayLimits(solanaId, {
  dailyLimitCents: 50000, // $500/day max
  transactionLimitCents: 5000, // $50 per transaction max
  maxTransactionsPerHour: 10,
});
```

## 📊 Monitoring

### View Today's Statistics
```typescript
import { getGatewayStatus } from '@/features/gateways/actions';

const result = await getGatewayStatus();
// Shows for each gateway:
// - Today's transaction count
// - Today's volume (USD)
// - Failed transactions
// - Current fees
```

### View Change History
```typescript
import { getGatewayAuditLog } from '@/features/gateways/actions';

const logs = await getGatewayAuditLog();
// Shows who changed what, when, and why
```

### View 30-Day Statistics
```typescript
import { getGatewayDailyStats } from '@/features/gateways/actions';

const stats = await getGatewayDailyStats(ethereumId, 30);
// Daily breakdown of volume, transactions, failures
```

## ✅ Payment Flow with Admin Control

### User initiates payment:
1. Frontend calls `getActiveGatewaysForUser()` → Gets only enabled networks
2. User selects gateway and amount
3. Frontend calls `POST /functions/v1/check_gateway` → Validates amount, fees, limits
4. If valid: Show fee to user, let them proceed
5. Process payment with admin-set fees
6. Update gateway_daily_stats

### Behind the scenes:
- ✅ Gateways table controls which networks are visible
- ✅ Fees table stores per-network fees
- ✅ Limits table enforces transaction/daily/monthly caps
- ✅ Daily stats track real-time volume
- ✅ Audit log records all admin changes

## 🔐 Security Notes

1. **Only admins** can change gateway settings (role-based access)
2. **All changes logged** with admin ID and timestamp
3. **Audit trail** is immutable (for compliance)
4. **Users can only see** enabled gateways
5. **RLS policies** prevent unauthorized access

## 📋 Default Configuration (After Migration)

| Gateway | Status | Visible | Fee |
|---------|--------|---------|-----|
| **Heleket** | ✅ Enabled | ✅ Yes | 1.5% |
| **TON** | ✅ Enabled | ✅ Yes | 0.5% |
| **Ethereum** | ❌ Disabled | ❌ No | 0.5% |
| **Polygon** | ❌ Disabled | ❌ No | 0.5% |
| **BSC** | ❌ Disabled | ❌ No | 0.5% |
| **Solana** | ❌ Disabled | ❌ No | 0.5% |

To enable more:
```typescript
await setupGatewayPreset('standard');
// Enables: Heleket, TON, Ethereum, Polygon
// Keeps disabled: BSC, Solana
```

## 🐛 Troubleshooting

**Q: Users don't see any gateways?**
- A: Check database: `SELECT * FROM payment_gateways WHERE enabled=true AND show_in_ui=true;`

**Q: Fees not showing up?**
- A: Ensure payment component calls `getActiveGatewaysForUser()` on mount

**Q: Can't toggle gateway?**
- A: Check admin role: `SELECT * FROM admin_roles WHERE email='your@email.com';`

**Q: Changes not appearing?**
- A: Check RLS: `SELECT * FROM gateway_audit_log ORDER BY created_at DESC;`

## 🎯 Next Steps

1. ✅ Run migration
2. ✅ Deploy edge function
3. ✅ Update admin dashboard
4. ✅ Update payment selector component
5. ✅ Test: Enable/disable networks
6. ✅ Test: Change fees
7. ✅ Monitor: Check daily stats
8. ✅ Production: Start with heleket-ton preset

---

**Need help?** See full documentation in `docs/GATEWAY_ADMIN_CONTROL.md`
