# 🎯 Admin Gateway Control - Quick Reference Card

## 👨‍💼 Admin Dashboard Quick Commands

### Enable/Disable a Network
```typescript
// Method 1: Dashboard (Easiest)
1. Go to /admin/gateways
2. Find network in table
3. Click toggle switch
4. DONE! ✅

// Method 2: Code (For automation)
import { toggleGateway } from '@/features/gateways/actions';
await toggleGateway(networkId, true);  // enable
await toggleGateway(networkId, false); // disable
```

### Change Fees
```typescript
// Dashboard
1. Click "Edit" on fee column
2. Enter new percentage
3. Click "Save"

// Code
import { updateGatewayFees } from '@/features/gateways/actions';
await updateGatewayFees(networkId, 0.5); // 0.5% fee
```

### Apply Preset Configuration
```typescript
// Dashboard
1. Select from dropdown: "Heleket + TON"
2. Click "Apply Preset"
3. All networks configured! ✅

// Code
import { setupGatewayPreset } from '@/features/gateways/actions';
await setupGatewayPreset('heleket-ton');

// Options:
// - 'heleket-only' (fiat only)
// - 'ton-only' (crypto only)
// - 'heleket-ton' (both)
// - 'standard' (heleket + ton + eth + polygon)
// - 'crypto-all' (all 5 networks)
```

### View Today's Volume
```typescript
// Dashboard: Automatic
// Shows on main table:
// - TON: 3,400 txns, $22,000, 0 failed
// - Ethereum: 450 txns, $8,500, 5 failed ⚠️

// Code
import { getGatewayStatus } from '@/features/gateways/actions';
const result = await getGatewayStatus();
console.log(result.gateways);
```

### View Change History
```typescript
// Dashboard
1. Scroll to "Change History" section
2. See all admin changes with timestamps

// Code
import { getGatewayAuditLog } from '@/features/gateways/actions';
const logs = await getGatewayAuditLog();
```

---

## 👤 User Perspective

### What Users See
```
When Admin Enables TON + Heleket:
✅ Bank Transfer (1.5% fee)
✅ TON Wallet (0.5% fee)

When Admin Disables TON:
✅ Bank Transfer (1.5% fee)
❌ TON Wallet (hidden)

When Admin Changes TON Fee to 0%:
✅ Bank Transfer (1.5% fee)
✅ TON Wallet (0% fee - free!)
```

---

## 🔧 Developer Integration

### Add Payment Selector to Frontend
```typescript
'use client';
import { getActiveGatewaysForUser } from '@/features/gateways/actions';

export function PaymentSelector() {
  const [gateways, setGateways] = useState([]);
  
  useEffect(() => {
    getActiveGatewaysForUser().then(result => {
      setGateways(result.gateways); // Only enabled ones
    });
  }, []);
  
  return (
    <div>
      {gateways.map(gateway => (
        <button key={gateway.name}>
          {gateway.display_name}
          <span>{gateway.fee_percentage}% fee</span>
        </button>
      ))}
    </div>
  );
}
```

### Check if Payment is Allowed
```typescript
// Before user pays
const response = await fetch(
  `${SUPABASE_URL}/functions/v1/check_gateway`,
  {
    method: 'POST',
    body: JSON.stringify({
      gatewayId: 'ton',
      amountCents: 10000 // $100
    }),
  }
);

const { canProcess, fee } = await response.json();

if (canProcess) {
  console.log(`You can pay. Fee: $${fee.total / 100}`);
} else {
  console.log('Cannot process: limit exceeded');
}
```

---

## 🆘 Troubleshooting

### "Users don't see any gateways"
```sql
-- Check database
SELECT name, enabled, show_in_ui, status 
FROM payment_gateways 
WHERE enabled=true AND show_in_ui=true;

-- If empty: No gateways enabled
-- Solution: Go to dashboard, enable at least one
```

### "Fees not showing"
```typescript
// Check frontend is calling the function
import { getActiveGatewaysForUser } from '@/features/gateways/actions';
const result = await getActiveGatewaysForUser();
console.log(result.gateways); // Should have fee_percentage
```

### "Payment rejected for no reason"
```typescript
// Check the gateway validation
const response = await fetch('/functions/v1/check_gateway', {
  method: 'POST',
  body: JSON.stringify({ gatewayId, amountCents }),
});
const result = await response.json();
console.log(result); // Shows why it was rejected
```

### "Audit log doesn't show my changes"
```sql
-- Check if you have admin role
SELECT * FROM admin_roles WHERE email='your@email.com';

-- If not found: You need to be admin
-- Ask admin to add you
```

---

## 📊 Default Configuration

| Network | Status | Fee | Visible |
|---------|--------|-----|---------|
| Heleket | ✅ ON | 1.5% | ✅ Yes |
| TON | ✅ ON | 0.5% | ✅ Yes |
| Ethereum | ❌ OFF | 0.5% | ❌ No |
| Polygon | ❌ OFF | 0.5% | ❌ No |
| BSC | ❌ OFF | 0.5% | ❌ No |
| Solana | ❌ OFF | 0.5% | ❌ No |

To change: Go to `/admin/gateways` and modify

---

## ⚡ Common Scenarios (One-Liners)

```typescript
// Scenario: "Disable everything except Heleket"
await setupGatewayPreset('heleket-only');

// Scenario: "Add TON to Heleket"
await setupGatewayPreset('heleket-ton');

// Scenario: "Enable all crypto networks"
await setupGatewayPreset('crypto-all');

// Scenario: "Ethereum is having issues"
await updateGatewayStatus(ethereumId, 'maintenance');

// Scenario: "Make SOL free for 24 hours"
await updateGatewayFees(solanaId, 0);

// Scenario: "Check if Polygon working"
const { gateways } = await getGatewayStatus();
const polygon = gateways.find(g => g.name === 'polygon');
console.log(polygon.today_transactions, polygon.today_failed);

// Scenario: "Who disabled Ethereum?"
const logs = await getGatewayAuditLog(ethereumId);
console.log(logs[0].admin_email, logs[0].action, logs[0].reason);

// Scenario: "How much volume today?"
const { gateways } = await getGatewayStatus();
const total = gateways.reduce((sum, g) => sum + g.today_volume_usd, 0);
console.log(`Total today: $${total}`);
```

---

## 🔐 Security Checklist

```
✅ Only admins can modify gateways
✅ All changes logged with admin ID
✅ Users can only see enabled networks
✅ Cannot delete audit logs
✅ Database enforces via RLS policies
✅ Edge function validates server-side
✅ No fees can be bypassed from frontend
```

---

## 📱 Mobile Admin Access

Dashboard works on mobile:
1. Go to `yoursite.com/admin/gateways`
2. Can view gateways
3. Can toggle enable/disable
4. Can edit fees
5. Can apply presets

**Perfect for** admins who need to react quickly to issues

---

## 🚀 Deployment Quick Reference

### Step 1: Database
```bash
supabase migration up
```

### Step 2: Edge Function
```bash
supabase functions deploy check_gateway
```

### Step 3: Frontend
```bash
npm run build && npm run deploy
```

### Step 4: Verify
```typescript
// Check gateways exist
const result = await getGatewayStatus();
console.log(result.gateways.length); // Should be 6

// Check users see them
const userResult = await getActiveGatewaysForUser();
console.log(userResult.gateways.length); // Should be 2+ (enabled ones)
```

---

## 💾 Backup & Recovery

### Backup audit log (for compliance)
```sql
-- Export all changes
\COPY (
  SELECT * FROM gateway_audit_log 
  ORDER BY created_at DESC
) TO 'gateway_audit_backup.csv' WITH CSV HEADER;
```

### Restore previous state
```typescript
// View audit log to see what changed
const logs = await getGatewayAuditLog();

// Manually restore by doing opposite action
await updateGatewayFees(networkId, previousFee);
```

### Rollback entire feature
```bash
# If critical issues
supabase migration down
# All gateway tables deleted
# System reverts to previous state
```

---

## 📞 Support Matrix

| Issue | Check Doc | Section |
|-------|-----------|---------|
| How to enable network | GATEWAY_SETUP_QUICK_START | Admin Actions |
| How to change fees | GATEWAY_SETUP_QUICK_START | Change Fees |
| Fees not applied | GATEWAY_ADMIN_CONTROL | Troubleshooting |
| Can't toggle | GATEWAY_ADMIN_CONTROL | Troubleshooting |
| Users see wrong networks | GATEWAY_ADMIN_CONTROL | Troubleshooting |
| Emergency disable | GATEWAY_ADMIN_SCENARIOS | Scenario 10 |
| How it works | GATEWAY_ARCHITECTURE | System Overview |
| How to deploy | GATEWAY_IMPLEMENTATION_CHECKLIST | Phase 7-8 |

---

## 🎓 Training (2 minutes)

1. **What it is**: System to control which payment networks users see
2. **What admin does**: Enable/disable networks, set fees, monitor volume
3. **What users see**: Only enabled networks with correct fees
4. **How to use**: Go to `/admin/gateways`, toggle switches, edit fees
5. **Emergency**: Can disable any network in seconds
6. **Audit**: All changes logged for compliance
7. **Monitoring**: See daily volume per network

---

## 🎯 Key Takeaways

| What | Where |
|------|-------|
| View all gateways | `/admin/gateways` |
| Toggle on/off | Click switch on dashboard |
| Change fees | Click "Edit" on fee column |
| Apply presets | Select from dropdown |
| Check volume | Look at "Today" column |
| View changes | Scroll to audit log section |
| Emergency disable | Set status to "maintenance" |
| See which users saw | Check audit_log table |

---

**Print this card. Stick it on your monitor.** 📌

All the commands and actions you need are above. ✅
