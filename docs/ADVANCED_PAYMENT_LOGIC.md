
# Advanced Payment & Order Processing Logic

## 1. Advanced Service Health Algorithm
The service health calculation has been upgraded from a simple failure count to a time-windowed, provider-aware algorithm.

### Algorithm Details
- **Window**: Only orders from the last **15 minutes** are considered for immediate health drops.
- **Criteria for Health Drop**:
  - Success rate falls below **80%**.
  - **AND** at least **5 distinct users** are affected (prevents single-user issues from crashing health).
- **Excluded Failures**: Failures caused by the following are **not** counted against service health:
  - Insufficient platform balance with the provider.
  - Insufficient user wallet balance.
  - Configuration/API key errors.
- **Statuses**:
  - **GOOD**: Success rate >= 80% with sufficient data.
  - **FAIR**: Success rate 60% - 79%.
  - **POOR**: Success rate < 60%.
  - **NEW**: Fewer than 5 orders or 5 distinct users in the window.

### Auditability
All health status changes are logged in the `service_health_history` table with the metrics that triggered the change.

---

## 2. Provider Balance Escalation
When the platform's balance with a provider is insufficient to fulfill an order:

- **User Response**: Returns a `503 Service Unavailable` with the message: *"Service currently unavailable – our team has been notified"*.
- **Internal Ticket**: An automatic `admin_alert` notification is created containing:
  - `userId`, `serviceId`, `providerId`.
  - `requestedQuantity`.
  - `remainingCredit` vs `requiredCredit`.
- **Logic**: This check happens **before** attempting the order and is independent of the user's personal balance.

---

## 3. Korapay Webhook & Idempotency
The Korapay deposit flow is now fully automated and resilient.

- **Idempotency**: All incoming webhooks are logged in `webhook_logs`. If a duplicate notification arrives for the same reference and event, it is ignored.
- **Atomicity**: Transaction updates and balance increments are handled via a single `process_successful_deposit` RPC function to ensure data consistency.
- **Slow Processing Alerts**: If a webhook takes longer than **30 seconds** to process, an admin alert is automatically triggered.
- **Automatic Credit**: The system now handles `charge.success` and `transfer.success` automatically without requiring manual "Verify" clicks.
