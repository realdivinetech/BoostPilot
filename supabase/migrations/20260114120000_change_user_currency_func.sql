-- Migration: Add function to safely change user currency with balance conversion
-- Date: 2026-01-14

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
