# Gateway Admin Control Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BOOSTPILOT PAYMENT SYSTEM                    │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  ADMIN DASHBOARD (Admin Only)                                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │  GatewayManagementPanel Component                            │   │
│  ├──────────────────────────────────────────────────────────────┤   │
│  │  • View all gateways with status                            │   │
│  │  • Toggle enable/disable with switches                      │   │
│  │  • Edit fees inline                                          │   │
│  │  • Apply quick presets                                       │   │
│  │  • View today's volume per gateway                           │   │
│  │  • See failed transactions                                   │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  Admin Actions (Server-Side):                                        │
│  • getGatewayStatus()                                               │
│  • toggleGateway()                                                  │
│  • updateGatewayFees()                                              │
│  • updateGatewayLimits()                                            │
│  • setupGatewayPreset()                                             │
│  • getGatewayAuditLog()                                             │
│  • getGatewayDailyStats()                                           │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              │ (Admin Actions)
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│  SUPABASE BACKEND                                                    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│  Database Tables:                                                    │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ payment_gateways                                             │   │
│  │ • id, name, display_name, status, enabled, fee_percentage   │   │
│  │ • fixed_fee_cents, min/max_transaction_cents                │   │
│  │ • gateway_config, show_in_ui, display_order                │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ gateway_limits                                               │   │
│  │ • gateway_id, daily_limit_cents, monthly_limit_cents        │   │
│  │ • transaction_limit_cents, max_transactions_per_hour        │   │
│  │ • max_transactions_per_day                                   │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ gateway_daily_stats                                          │   │
│  │ • gateway_id, date, transaction_count, total_volume_cents   │   │
│  │ • failed_count, avg_processing_time_ms                       │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │ gateway_audit_log                                            │   │
│  │ • admin_id, gateway_id, action, previous_values, new_values │   │
│  │ • reason, created_at (immutable, for compliance)             │   │
│  └──────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  Views:                                                              │
│  • gateway_status_view (joins tables for admin dashboard)           │
│  • get_active_gateways() (returns only enabled gateways)            │
│                                                                       │
│  Functions:                                                          │
│  • update_gateway_status()                                          │
│  • update_gateway_fees()                                            │
│  • RLS Policies (admin-only access)                                 │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
          │                          │                         │
          │                          │                         │
    (Admin calls)           (User checks)               (Background)
          │                          │                         │
          ▼                          ▼                         ▼
┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐
│ Edge Function    │    │ Edge Function    │    │ Update Daily     │
│ check_gateway    │    │ process_crypto   │    │ Stats (cron)     │
│                  │    │ payment          │    │                  │
│ - Validates      │    │                  │    │ Runs every hour  │
│   amount         │    │ - Processes all  │    │ to aggregate     │
│ - Checks limits  │    │   payment types  │    │ volume data      │
│ - Calculates fee │    │ - Applies fees   │    │                  │
│ - Returns can    │    │ - Creates        │    │                  │
│   process flag   │    │   transactions   │    │                  │
│                  │    │ - Updates balance│    │                  │
│                  │    │ - Logs audit     │    │                  │
│                  │    │   trail          │    │                  │
└──────────────────┘    └──────────────────┘    └──────────────────┘
```

## Payment Flow with Admin Control

```
┌────────────────────────────────────────────────────────────────────┐
│ USER INITIATES PAYMENT                                             │
└────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ Frontend calls:     │
                    │ getActiveGateways   │
                    │ ForUser()           │
                    └─────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ Backend returns     │
                    │ only enabled        │
                    │ gateways            │
                    └─────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ User selects        │
                    │ gateway +           │
                    │ enters amount       │
                    └─────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ Frontend calls:     │
                    │ POST /functions     │
                    │ /v1/check_gateway   │
                    │ { gatewayId,        │
                    │   amountCents }     │
                    └─────────────────────┘
                              │
                              ▼
         ┌────────────────────────────────────────┐
         │ Edge Function Checks:                   │
         │ • Is gateway enabled?                   │
         │ • Is amount within min/max?             │
         │ • Daily limit not exceeded?             │
         │ • Monthly limit not exceeded?           │
         │ • Transaction rate OK?                  │
         └────────────────────────────────────────┘
                              │
                    ┌─────────┴─────────┐
                    │                   │
                    ▼                   ▼
          ✅ Can Process    ❌ Cannot Process
                    │                   │
          ┌─────────▼─────────┐    ┌────▼───────────┐
          │ Calculate fees:    │    │ Return error:  │
          │ • Percentage fee   │    │ • Amount too   │
          │ • Fixed fee        │    │   low/high     │
          │ • Total fee        │    │ • Limit exceed │
          │                    │    │ • Not enabled  │
          └─────────┬──────────┘    └────────────────┘
                    │
          ┌─────────▼──────────┐
          │ Return to frontend:│
          │ { canProcess: true,│
          │   fee: { ... } }   │
          └─────────┬──────────┘
                    │
                    ▼
        ┌──────────────────────────┐
        │ Show fee to user:        │
        │ "Amount: $100"           │
        │ "Fee: $0.50 (0.5%)"      │
        │ "Total: $100.50"         │
        └─────────┬────────────────┘
                    │
                    ▼
        ┌──────────────────────────┐
        │ User confirms payment    │
        └─────────┬────────────────┘
                    │
                    ▼
    ┌────────────────────────────────────┐
    │ Frontend sends payment for         │
    │ processing (network-specific)      │
    └─────────┬──────────────────────────┘
              │
    ┌─────────┴──────────────────┐
    │                            │
    ▼                            ▼
 Crypto Network           Fiat Gateway
 • TON                    • Heleket
 • Ethereum               • Bank transfer
 • Polygon                • etc
 • BSC
 • Solana
    │                            │
    └─────────┬──────────────────┘
              │
              ▼
    ┌────────────────────────────────────┐
    │ Transaction completes,             │
    │ webhook received                   │
    └─────────┬──────────────────────────┘
              │
              ▼
    ┌────────────────────────────────────┐
    │ Edge Function:                     │
    │ process_crypto_payment             │
    │ or process_fiat_payment            │
    │                                    │
    │ • Verify transaction               │
    │ • Apply admin-set fee              │
    │ • Update user balance              │
    │ • Create transaction record        │
    │ • Update gateway_daily_stats       │
    │ • Log to audit trail               │
    └─────────┬──────────────────────────┘
              │
              ▼
    ┌────────────────────────────────────┐
    │ Database updates:                  │
    │ • users.balance increased          │
    │ • gateway_daily_stats updated      │
    │ • gateway_audit_log entry created  │
    │ • transactions table updated       │
    └────────────────────────────────────┘
```

## Admin Control Workflow

```
┌────────────────────────────────────────────────────────────────────┐
│ ADMIN CHANGES SETTINGS                                             │
└────────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              │               │               │
              ▼               ▼               ▼
        Toggle Enable/  Change Fees    Apply Preset
        Disable         (%)             (Quick config)
              │               │               │
              └───────────────┼───────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ Server Action:      │
                    │ • Validate input    │
                    │ • Check admin role  │
                    │ • Update DB table   │
                    │ • Log to audit log  │
                    └─────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ Database updates:   │
                    │ • Gateway status    │
                    │   changed           │
                    │ • Audit log entry   │
                    │   created           │
                    └─────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │ User sees changes   │
                    │ immediately on:     │
                    │ • Next page load    │
                    │ • Next payment      │
                    │   attempt           │
                    └─────────────────────┘

Audit Trail Captured:
┌────────────────────────────────────────────────────────────────────┐
│ gateway_audit_log entry:                                           │
│ • admin_id: uuid of who made change                                │
│ • gateway_id: which gateway changed                                │
│ • action: 'enable', 'disable', 'fee_change', etc                  │
│ • previous_values: { enabled: true }                               │
│ • new_values: { enabled: false }                                   │
│ • reason: "Network maintenance"                                    │
│ • created_at: timestamp                                            │
│ → Immutable for compliance                                         │
└────────────────────────────────────────────────────────────────────┘
```

## Data Model Relationships

```
┌──────────────────────┐
│ payment_gateways     │
├──────────────────────┤
│ id (PK)              │
│ name                 │
│ display_name         │
│ status               │
│ enabled              │
│ fee_percentage       │
│ fixed_fee_cents      │
│ show_in_ui           │
└──────────────────────┘
        │
        │ 1 to N
        │
        ├─────────┬─────────┬─────────┐
        │         │         │         │
        ▼         ▼         ▼         ▼
    ┌─────────┐ ┌──────────────┐ ┌──────────────────┐
    │ gateway │ │ gateway_audit│ │ gateway_daily_   │
    │ limits  │ │ log          │ │ stats            │
    └─────────┘ └──────────────┘ └──────────────────┘
    • daily    │ • admin_id     │ • date
      limit    │ • action       │ • tx_count
    • monthly  │ • prev_values  │ • volume
      limit    │ • new_values   │ • failed_count
    • txn      │ • reason       │
      limit    │ • timestamp    │
```

## Security & RLS

```
┌────────────────────────────────────────────────────────────────────┐
│ ROW LEVEL SECURITY (RLS) POLICIES                                  │
└────────────────────────────────────────────────────────────────────┘

payment_gateways:
  ├─ SELECT: WHERE enabled = true  (users can see)
  ├─ UPDATE: check_is_admin()      (only admins)
  └─ DELETE: check_is_admin()      (only admins)

gateway_limits:
  └─ ALL: check_is_admin()         (admins only)

gateway_daily_stats:
  └─ ALL: check_is_admin()         (admins only)

gateway_audit_log:
  ├─ SELECT: check_is_admin()      (read changes)
  └─ INSERT: check_is_admin()      (log changes)

✅ Result: Strong security model
  • Users see only enabled networks
  • Only admins can modify settings
  • All changes logged
  • Complete audit trail for compliance
```

## Deployment Flow

```
Local Development:
  └─ Create migration file
      └─ Test locally with supabase start
          └─ Deploy to Supabase project

Supabase Project:
  └─ Migration runs
      └─ Creates all tables
          └─ Inserts default data
              └─ Functions available
                  └─ RLS policies active

Frontend Update:
  └─ Add admin page
      └─ Add GatewayManagementPanel
          └─ Update payment selector
              └─ Call getActiveGatewaysForUser()

Testing:
  ├─ Admin: Enable/disable networks
  ├─ Admin: Change fees
  ├─ Admin: Apply presets
  ├─ User: See only enabled networks
  ├─ User: Fees shown correctly
  └─ Monitor: Check daily stats

Production:
  ├─ Run migration on production DB
  ├─ Deploy edge function
  ├─ Deploy updated frontend
  ├─ Start with heleket-ton preset
  ├─ Monitor volume daily
  ├─ Gradually enable more networks
  └─ Success! 🎉
```

---

**This architecture ensures:**
- ✅ Admins control payment availability
- ✅ Users see only enabled networks
- ✅ Fees applied correctly
- ✅ All changes logged for compliance
- ✅ System responds instantly to changes
- ✅ Complete audit trail maintained
- ✅ Secure role-based access
