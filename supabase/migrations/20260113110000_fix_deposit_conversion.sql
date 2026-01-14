
-- Function to safely increment balance using USD as canonical storage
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
