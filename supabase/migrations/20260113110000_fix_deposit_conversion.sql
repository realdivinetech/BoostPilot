
-- Function to safely increment balance with currency conversion for deposits
CREATE OR REPLACE FUNCTION public.add_funds_with_conversion(
    p_user_id UUID,
    p_amount_usd NUMERIC
) RETURNS NUMERIC AS $$
DECLARE
    v_currency TEXT;
    v_rate NUMERIC;
    v_spread NUMERIC;
    v_final_amount NUMERIC;
BEGIN
    -- 1. Get user currency
    SELECT currency INTO v_currency FROM public.users WHERE id = p_user_id;
    
    -- 2. Calculate converted amount
    IF v_currency IS NULL OR v_currency = 'USD' THEN
        v_final_amount := p_amount_usd;
    ELSE
        SELECT rate, spread_pct INTO v_rate, v_spread 
        FROM public.fx_rates 
        WHERE target_currency = v_currency;
        
        IF NOT FOUND THEN
            v_final_amount := p_amount_usd;
        ELSE
            -- Use the same conversion logic as the rest of the system
            v_final_amount := p_amount_usd * v_rate * (1 + (COALESCE(v_spread, 0) / 100));
        END IF;
    END IF;

    -- 3. Update balance
    UPDATE public.users 
    SET balance = balance + v_final_amount 
    WHERE id = p_user_id;

    RETURN v_final_amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION public.add_funds_with_conversion IS 'Increments user balance by converting USD deposit amount to user currency using current FX rates and spread.';
