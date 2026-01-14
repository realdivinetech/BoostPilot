
-- Migration: Fix Currency System and Normalize Balances
-- Date: 2026-01-14
-- Description: Consolidates all currency-related fixes into a new migration file.

-- 1. Normalize all user balances to USD canonical
-- This restores users.balance and users.spent_balance to USD by dividing by fx rate for current currency.
DO $$
BEGIN
  -- Normalize balances and spent_balance to USD
  UPDATE public.users u
  SET 
    balance = CASE 
      WHEN u.currency = 'USD' OR u.currency IS NULL THEN u.balance
      ELSE u.balance / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = u.currency), 1)
    END,
    spent_balance = CASE 
      WHEN u.currency = 'USD' OR u.currency IS NULL THEN u.spent_balance
      ELSE u.spent_balance / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = u.currency), 1)
    END,
    updated_at = NOW();

  -- Ensure orders.charge_usd reflects USD canonical
  UPDATE public.orders o
  SET charge_usd = CASE 
    WHEN o.currency = 'USD' OR o.currency IS NULL THEN o.charge
    ELSE o.charge / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = o.currency), 1)
  END
  WHERE o.charge IS NOT NULL AND o.charge > 0;
END $$;

-- 2. Update change_user_currency to only change display preference
CREATE OR REPLACE FUNCTION public.change_user_currency(
    p_user_id UUID,
    p_new_currency TEXT
) RETURNS JSONB AS $$
DECLARE
    v_updated_user RECORD;
BEGIN
    UPDATE public.users 
    SET 
        currency = p_new_currency,
        updated_at = NOW()
    WHERE id = p_user_id
    RETURNING * INTO v_updated_user;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'User not found');
    END IF;

    RETURN jsonb_build_object(
        'success', true, 
        'user', to_jsonb(v_updated_user)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.change_user_currency IS 'Changes user preferred currency only; balance remains stored as USD canonical.';

-- 3. Update add_funds_with_conversion to store USD canonical balance
CREATE OR REPLACE FUNCTION public.add_funds_with_conversion(
    p_user_id UUID,
    p_amount_usd NUMERIC
) RETURNS NUMERIC AS $$
BEGIN
    -- Always store balances in USD to avoid FX drift
    UPDATE public.users 
    SET balance = balance + p_amount_usd 
    WHERE id = p_user_id;

    -- Return the USD amount added
    RETURN p_amount_usd;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.add_funds_with_conversion IS 'Increments user balance by USD amount; display conversion handled at application layer.';
