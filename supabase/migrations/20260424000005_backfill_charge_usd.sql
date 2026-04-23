-- Backfill Historical Orders with Missing charge_usd
-- Date: 2026-04-24  
-- Purpose: Ensure all orders have charge_usd populated for refund consistency

-- First, identify orders missing charge_usd
-- SELECT COUNT(*) FROM public.orders WHERE charge_usd IS NULL;

-- Backfill strategy:
-- For orders with charge but no charge_usd, we estimate based on currency and charge
-- This is a best-effort since we've lost the original FX rate information

DO $$ 
DECLARE
  v_missing_count INTEGER;
  v_processed_count INTEGER := 0;
BEGIN
  -- Count how many orders are missing charge_usd
  SELECT COUNT(*) INTO v_missing_count
  FROM public.orders
  WHERE charge_usd IS NULL AND charge IS NOT NULL;

  IF v_missing_count > 0 THEN
    -- Log the backfill operation
    RAISE NOTICE 'Starting backfill of % orders with missing charge_usd', v_missing_count;

    -- Backfill: For USD currency, charge_usd = charge
    UPDATE public.orders
    SET charge_usd = charge
    WHERE charge_usd IS NULL 
      AND charge IS NOT NULL
      AND currency = 'USD';
    
    GET DIAGNOSTICS v_processed_count = ROW_COUNT;
    RAISE NOTICE 'Backfilled % USD orders with charge_usd = charge', v_processed_count;

    -- For non-USD orders, attempt to backfill using current FX rates (not historically accurate)
    -- This is a fallback - recommend manual review of these orders
    UPDATE public.orders o
    SET charge_usd = ROUND(o.charge / fx.rate, 6)
    FROM public.fx_rates fx
    WHERE o.charge_usd IS NULL 
      AND o.charge IS NOT NULL
      AND o.currency != 'USD'
      AND fx.target_currency = o.currency;
    
    GET DIAGNOSTICS v_processed_count = ROW_COUNT;
    RAISE NOTICE 'Backfilled % non-USD orders using current FX rates (manual review recommended)', v_processed_count;

    -- For any still-missing charge_usd, use charge as a default (worst case)
    UPDATE public.orders
    SET charge_usd = charge
    WHERE charge_usd IS NULL AND charge IS NOT NULL;

    RAISE NOTICE 'Backfill complete. All orders should now have charge_usd populated.';
  ELSE
    RAISE NOTICE 'No orders missing charge_usd - backfill not needed';
  END IF;
END;
$$;

-- Now apply constraint to prevent future NULL values
ALTER TABLE public.orders
ALTER COLUMN charge_usd SET NOT NULL;
