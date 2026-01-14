-- Migration: Fix create_order_atomic balance check and deduction
-- Date: 2026-01-14
-- Description: Ensures create_order_atomic uses USD canonical balance for checks and deductions.

DO $$
BEGIN
  EXECUTE $func$
  CREATE OR REPLACE FUNCTION public.create_order_atomic(
      p_user_id UUID,
      p_service_id INTEGER,
      p_quantity INTEGER,
      p_charge NUMERIC,        -- Amount in user currency (for display/tracking)
      p_charge_usd NUMERIC,    -- Amount in USD (for actual balance deduction)
      p_cost NUMERIC,          -- Provider cost in USD
      p_currency TEXT,
      p_link TEXT,
      p_details JSONB,
      p_promo_code TEXT,
      p_discount_amount NUMERIC,
      p_drip JSONB,
      p_schedule_at TIMESTAMPTZ DEFAULT NULL
  ) RETURNS UUID AS $body$
  DECLARE
      v_order_id UUID;
      v_user_balance NUMERIC;
      v_user_currency TEXT;
      v_refill_days INTEGER;
      v_has_refill BOOLEAN;
      v_epsilon NUMERIC := 0.000001;
  BEGIN
      -- 1. Check and Lock User Balance
      -- v_user_balance is stored in USD canonical
      SELECT balance, currency INTO v_user_balance, v_user_currency FROM public.users WHERE id = p_user_id FOR UPDATE;

      -- CRITICAL FIX: Use p_charge_usd for balance check against v_user_balance (which is USD)
      -- Added epsilon to handle float precision issues
      IF v_user_balance < (p_charge_usd - v_epsilon) THEN
          RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
      END IF;

      -- 2. Get Service Refill Info
      SELECT has_refill, refill_days INTO v_has_refill, v_refill_days
      FROM public.services
      WHERE id = p_service_id;

      -- 3. Deduct Balance (USD Canonical)
      -- CRITICAL FIX: Deduct p_charge_usd from the USD balance
      UPDATE public.users 
      SET 
          balance = balance - p_charge_usd,
          updated_at = NOW()
      WHERE id = p_user_id;

      -- 4. Create Order Record
      INSERT INTO public.orders (
          user_id, service_id, link, quantity, status, cost, charge, charge_usd, currency,
          promo_code, discount_amount, drip, details, remaining, refill_expiry, schedule_at
      ) VALUES (
          p_user_id, p_service_id, p_link, p_quantity, 'pending', p_cost, p_charge, p_charge_usd,
          COALESCE(p_currency, v_user_currency, 'USD'), p_promo_code, p_discount_amount, p_drip, p_details,
          p_quantity, CASE WHEN v_has_refill AND v_refill_days > 0 THEN NOW() + (v_refill_days || ' days')::INTERVAL ELSE NULL END,
          p_schedule_at
      ) RETURNING id INTO v_order_id;

      -- 5. Create Transaction Record
      -- The transaction amount should reflect the charge in user currency for history, 
      -- but we store charge_usd in metadata for audit.
      INSERT INTO public.transactions (
          user_id, type, amount, currency, reference, status, metadata
      ) VALUES (
          p_user_id, 'order_charge', -p_charge, COALESCE(p_currency, v_user_currency, 'USD'),
          v_order_id::TEXT, 'success',
          jsonb_build_object(
              'order_id', v_order_id, 
              'service_id', p_service_id, 
              'quantity', p_quantity, 
              'charge_usd', p_charge_usd,
              'original_balance_usd', v_user_balance,
              'new_balance_usd', v_user_balance - p_charge_usd
          )
      );

      RETURN v_order_id;
  END;
  $body$ LANGUAGE plpgsql SECURITY DEFINER;
  $func$;
END $$;
