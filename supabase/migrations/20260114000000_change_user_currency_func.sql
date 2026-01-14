
-- Migration: Add function to safely change user currency with balance conversion
-- Date: 2026-01-14

CREATE OR REPLACE FUNCTION public.change_user_currency(
    p_user_id UUID,
    p_new_currency TEXT
) RETURNS JSONB AS $$
DECLARE
    v_old_currency TEXT;
    v_old_balance NUMERIC;
    v_old_spent_balance NUMERIC;
    v_usd_balance NUMERIC;
    v_usd_spent_balance NUMERIC;
    v_new_balance NUMERIC;
    v_new_spent_balance NUMERIC;
    v_old_rate NUMERIC;
    v_new_rate NUMERIC;
    v_updated_user RECORD;
BEGIN
    -- 1. Get current user data
    SELECT currency, balance, spent_balance 
    INTO v_old_currency, v_old_balance, v_old_spent_balance 
    FROM public.users 
    WHERE id = p_user_id 
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'User not found');
    END IF;

    -- 2. If same currency, just return
    IF v_old_currency = p_new_currency THEN
        RETURN jsonb_build_object('success', true, 'message', 'Currency is already ' || p_new_currency);
    END IF;

    -- 3. Convert old values to USD (base)
    -- Balance
    IF v_old_currency = 'USD' THEN
        v_usd_balance := v_old_balance;
        v_usd_spent_balance := v_old_spent_balance;
    ELSE
        SELECT rate INTO v_old_rate FROM public.fx_rates WHERE target_currency = v_old_currency;
        IF v_old_rate IS NULL OR v_old_rate = 0 THEN
            v_usd_balance := v_old_balance; -- Fallback if rate not found
            v_usd_spent_balance := v_old_spent_balance;
        ELSE
            v_usd_balance := v_old_balance / v_old_rate;
            v_usd_spent_balance := v_old_spent_balance / v_old_rate;
        END IF;
    END IF;

    -- 4. Convert USD to new currency
    IF p_new_currency = 'USD' THEN
        v_new_balance := v_usd_balance;
        v_new_spent_balance := v_usd_spent_balance;
    ELSE
        SELECT rate INTO v_new_rate FROM public.fx_rates WHERE target_currency = p_new_currency;
        IF v_new_rate IS NULL OR v_new_rate = 0 THEN
            -- If we don't have a rate for the new currency, we shouldn't allow the change
            -- or fallback to USD if it's a known currency but missing rate
            RAISE EXCEPTION 'FX rate for % not found', p_new_currency;
        END IF;
        v_new_balance := v_usd_balance * v_new_rate;
        v_new_spent_balance := v_usd_spent_balance * v_new_rate;
    END IF;

    -- 5. Update user
    UPDATE public.users 
    SET 
        currency = p_new_currency,
        balance = v_new_balance,
        spent_balance = v_new_spent_balance,
        updated_at = NOW()
    WHERE id = p_user_id
    RETURNING * INTO v_updated_user;

    RETURN jsonb_build_object(
        'success', true, 
        'old_currency', v_old_currency,
        'new_currency', p_new_currency,
        'old_balance', v_old_balance,
        'new_balance', v_new_balance,
        'user', to_jsonb(v_updated_user)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.change_user_currency IS 'Safely changes user currency and converts balance/spent_balance using current FX rates.';
