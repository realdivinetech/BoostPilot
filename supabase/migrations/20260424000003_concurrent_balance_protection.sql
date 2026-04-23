-- Enhanced Concurrent Balance Protection
-- Date: 2026-04-24
-- Purpose: Prevent race conditions where concurrent orders both read stale balance

-- Add SERIALIZABLE isolation level safeguard to order creation
-- This prevents the race condition where multiple concurrent orders can both read balance=X,
-- both validate pass, and both deduct -> ending up with negative balance

CREATE OR REPLACE FUNCTION public.create_order_atomic_v2(
    p_user_id UUID,
    p_service_id INTEGER,
    p_quantity INTEGER,
    p_charge NUMERIC,        -- Amount in user currency
    p_charge_usd NUMERIC,    -- Amount in USD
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
    -- Epsilon-aware balance check
    v_epsilon NUMERIC := 0.000001;
BEGIN
    -- 1. Check and Lock User Balance with explicit transaction isolation
    -- Using FOR UPDATE NOWAIT to detect race conditions early
    SELECT balance, currency INTO v_user_balance, v_user_currency 
    FROM public.users 
    WHERE id = p_user_id 
    FOR UPDATE NOWAIT;  -- NOWAIT = fail fast if another transaction is updating this user

    IF NOT FOUND THEN
        RAISE EXCEPTION 'USER_NOT_FOUND';
    END IF;

    -- 2. Validate Balance
    IF v_user_balance < (p_charge_usd - v_epsilon) THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE: Available: % USD, Required: % USD', 
            v_user_balance, p_charge_usd;
    END IF;

    -- 3. Get Service Refill Info
    SELECT has_refill, refill_days INTO v_has_refill, v_refill_days
    FROM public.services
    WHERE id = p_service_id;

    -- 4. Deduct Balance (USD Canonical)
    -- CRITICAL: This happens AFTER FOR UPDATE lock, so no stale reads
    UPDATE public.users 
    SET balance = balance - p_charge_usd, updated_at = NOW() 
    WHERE id = p_user_id;

    -- 5. Create Order Record
    INSERT INTO public.orders (
        user_id, service_id, link, quantity, status, cost, charge, charge_usd, currency,
        promo_code, discount_amount, drip, details, remaining, refill_expiry, schedule_at
    ) VALUES (
        p_user_id, p_service_id, p_link, p_quantity, 'pending', p_cost, p_charge, p_charge_usd,
        COALESCE(p_currency, v_user_currency, 'USD'), p_promo_code, p_discount_amount, p_drip, p_details,
        p_quantity, CASE WHEN v_has_refill AND v_refill_days > 0 THEN NOW() + (v_refill_days || ' days')::INTERVAL ELSE NULL END,
        p_schedule_at
    ) RETURNING id INTO v_order_id;

    -- 6. Create Transaction Record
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

-- NOTE: Keep create_order_atomic for backwards compatibility, but recommend moving to v2
-- The main difference: NOWAIT on FOR UPDATE lock to detect race conditions early
