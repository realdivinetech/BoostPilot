-- 1. Add refill_days to services table
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS refill_days INT DEFAULT 0;

-- 2. Add refill_expiry to orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS refill_expiry TIMESTAMPTZ;

-- 3. Update create_order_atomic to automatically set refill_expiry
CREATE OR REPLACE FUNCTION public.create_order_atomic(
    p_user_id UUID,
    p_service_id INT,
    p_quantity INT,
    p_charge NUMERIC,
    p_cost NUMERIC,
    p_link TEXT,
    p_details JSONB,
    p_promo_code TEXT,
    p_discount_amount NUMERIC,
    p_drip JSONB
)
RETURNS UUID AS $$
DECLARE
    v_order_id UUID;
    v_user_balance NUMERIC;
    v_refill_days INT;
    v_has_refill BOOLEAN;
BEGIN
    -- 1. Check and Lock User Balance
    SELECT balance INTO v_user_balance FROM public.users WHERE id = p_user_id FOR UPDATE;
    
    IF v_user_balance < p_charge THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
    END IF;

    -- 2. Get Service Refill Info
    SELECT has_refill, refill_days INTO v_has_refill, v_refill_days 
    FROM public.services 
    WHERE id = p_service_id;

    -- 3. Deduct Balance
    UPDATE public.users SET balance = balance - p_charge WHERE id = p_user_id;

    -- 4. Create Order Record (pending provider)
    INSERT INTO public.orders (
        user_id,
        service_id,
        link,
        quantity,
        status,
        cost,
        charge,
        currency,
        promo_code,
        discount_amount,
        drip,
        details,
        refill_expiry
    ) VALUES (
        p_user_id,
        p_service_id,
        p_link,
        p_quantity,
        'pending',
        p_cost,
        p_charge,
        'USD',
        p_promo_code,
        p_discount_amount,
        p_drip,
        p_details,
        CASE 
            WHEN v_has_refill AND v_refill_days > 0 THEN (NOW() + (v_refill_days || ' days')::INTERVAL)
            ELSE NULL 
        END
    ) RETURNING id INTO v_order_id;

    -- 5. Record Transaction
    INSERT INTO public.transactions (
        user_id,
        type,
        amount,
        currency,
        status,
        reference,
        metadata
    ) VALUES (
        p_user_id,
        'order_charge',
        -p_charge,
        'USD',
        'success',
        'ORD-' || v_order_id,
        jsonb_build_object(
            'order_id', v_order_id,
            'service_id', p_service_id,
            'quantity', p_quantity
        )
    );

    RETURN v_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
