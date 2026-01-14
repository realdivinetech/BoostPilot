# Balance Handling Fixes

## Issues Identified
1. **Balance Display Bug**: Header balance shows USD value with user's currency symbol instead of converting to user's currency
2. **Balance Check Bug**: Order placement compares USD balance directly with cost in user's currency
3. **Edge Cases**: Ensure getPrice handles missing FX rates gracefully

## Fixes Required
- [ ] Fix header balance display to convert USD balance to user's currency
- [ ] Fix balance check in handlePlaceOrder to convert balance to user's currency before comparison
- [ ] Fix balance check in canPlaceOrder to convert balance to user's currency before comparison
- [ ] Verify getPrice edge case handling (already implemented with high multiplier for missing rates)

## Testing
- [ ] Test balance display in header with different currencies
- [ ] Test balance display in balance menu (should already work)
- [ ] Test order placement with insufficient balance in different currencies
- [ ] Test order placement with sufficient balance
