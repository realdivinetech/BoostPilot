-- Fix create_order_atomic to handle balance deduction in USD correctly
-- The previous version was deducting p_charge (user currency) from balance (USD)

DO $$
BEGIN
    -- Drop the function first to handle signature changes
    DROP FUNCTION IF EXISTS public.create_order_atomic(UUID, INTEGER, INTEGER, NUMERIC, NUMERIC, TEXT, TEXT, JSONB, TEXT, NUMERIC, JSONB);
    DROP FUNCTION IF EXISTS public.create_order_atomic(UUID, INTEGER, INTEGER, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, JSONB, TEXT, NUMERIC, JSONB);
    
    -- Now create it with p_charge_usd
    EXECUTE $func$
    CREATE OR REPLACE FUNCTION public.create_order_atomic(
        p_user_id UUID,
        p_service_id INTEGER,
        p_quantity INTEGER,
        p_charge NUMERIC,        -- Amount in user currency (for recording)
        p_charge_usd NUMERIC,    -- Amount in USD (for balance deduction)
        p_cost NUMERIC,          -- Provider cost in USD
        p_currency TEXT,
        p_link TEXT,
        p_details JSONB,
        p_promo_code TEXT,
        p_discount_amount NUMERIC,
        p_drip JSONB
    )
    RETURNS UUID AS $body$
    DECLARE
        v_order_id UUID;
        v_user_balance NUMERIC;
        v_user_currency TEXT;
        v_refill_days INTEGER;
        v_has_refill BOOLEAN;
    BEGIN
        -- 1. Check and Lock User Balance
        SELECT balance, currency INTO v_user_balance, v_user_currency FROM public.users WHERE id = p_user_id FOR UPDATE;
        
        -- Use p_charge_usd for the balance check and deduction
        IF v_user_balance < p_charge_usd THEN
            RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
        END IF;

        -- 2. Get Service Refill Info
        SELECT has_refill, refill_days INTO v_has_refill, v_refill_days 
        FROM public.services 
        WHERE id = p_service_id;

        -- 3. Deduct Balance (Always in USD)
        UPDATE public.users SET balance = balance - p_charge_usd WHERE id = p_user_id;

        -- 4. Create Order Record
        INSERT INTO public.orders (
            user_id,
            service_id,
            link,
            quantity,
            status,
            cost,
            charge,
            charge_usd,
            currency,
            promo_code,
            discount_amount,
            drip,
            details,
            remaining,
            refill_expiry
        ) VALUES (
            p_user_id,
            p_service_id,
            p_link,
            p_quantity,
            'pending',
            p_cost,
            p_charge,
            p_charge_usd,
            COALESCE(p_currency, v_user_currency, 'USD'),
            p_promo_code,
            p_discount_amount,
            p_drip,
            p_details,
            p_quantity,
            CASE WHEN v_has_refill AND v_refill_days > 0 THEN NOW() + (v_refill_days || ' days')::INTERVAL ELSE NULL END
        ) RETURNING id INTO v_order_id;

        -- 5. Create Transaction Record
        INSERT INTO public.transactions (
            user_id,
            type,
            amount,
            currency,
            reference,
            status,
            metadata
        ) VALUES (
            p_user_id,
            'order_charge',
            -p_charge, -- Negative amount for deduction
            COALESCE(p_currency, v_user_currency, 'USD'),
            v_order_id::TEXT,
            'success',
            jsonb_build_object(
                'order_id', v_order_id,
                'service_id', p_service_id,
                'quantity', p_quantity,
                'charge_usd', p_charge_usd
            )
        );

        RETURN v_order_id;
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;
    $func$;
END $$;
