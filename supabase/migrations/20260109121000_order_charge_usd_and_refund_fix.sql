-- Add charge_usd column to orders table and update related functions
-- This ensures accurate refunds and balance management for multi-currency users

-- 1. Add the column
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS charge_usd NUMERIC(15, 6) DEFAULT 0.00;

-- 2. Update create_order_atomic to save charge_usd
DO $$
BEGIN
    DROP FUNCTION IF EXISTS public.create_order_atomic(UUID, INTEGER, INTEGER, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, JSONB, TEXT, NUMERIC, JSONB);
    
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
            charge_usd,      -- Store the USD amount deducted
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
            p_charge_usd,
            COALESCE(p_currency, v_user_currency, 'USD'),
            p_promo_code,
            p_discount_amount,
            p_drip,
            p_details,
            CASE WHEN v_has_refill AND v_refill_days > 0 THEN NOW() + (v_refill_days || ' days')::INTERVAL ELSE NULL END
        ) RETURNING id INTO v_order_id;

        RETURN v_order_id;
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;
END $$;

-- 3. Update sync_order_status to handle refunds in USD correctly
DO $$
BEGIN
    DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT, NUMERIC);
    
    CREATE OR REPLACE FUNCTION public.sync_order_status(
        p_order_id UUID,
        p_new_status public.order_status,
        p_remains INTEGER,
        p_start_count INTEGER,
        p_refund_amount NUMERIC,     -- This will now be treated as the amount in user currency for logs, but we will use charge_usd for balance
        p_refund_reason TEXT,
        p_cost NUMERIC DEFAULT NULL
    )
    RETURNS VOID AS $body$
    DECLARE
        v_old_status public.order_status;
        v_user_id UUID;
        v_service_id INTEGER;
        v_currency TEXT;
        v_charge_usd NUMERIC;
        v_charge_local NUMERIC;
        v_quantity INTEGER;
        v_refund_usd NUMERIC := 0;
        v_refund_local NUMERIC := 0;
    BEGIN
        -- Get order details including charge_usd
        SELECT status, user_id, service_id, currency, charge, charge_usd, quantity 
        INTO v_old_status, v_user_id, v_service_id, v_currency, v_charge_local, v_charge_usd, v_quantity
        FROM public.orders
        WHERE id = p_order_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Order % not found', p_order_id;
        END IF;

        -- Update order status
        UPDATE public.orders
        SET 
            status = p_new_status,
            remaining = p_remains,
            start_count = p_start_count,
            cost = COALESCE(p_cost, cost),
            delivered = CASE WHEN p_remains IS NOT NULL THEN quantity - p_remains ELSE delivered END,
            completed_at = CASE WHEN p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN NOW() ELSE completed_at END,
            updated_at = NOW(),
            last_sync_at = NOW()
        WHERE id = p_order_id;

        -- Handle refund if status is failed/cancelled/partial
        -- If p_refund_amount > 0, it's a hint that a refund is needed (e.g. manual trigger)
        -- Otherwise, if status is cancelled/failed/partial, we calculate it
        IF p_new_status IN ('cancelled', 'refunded', 'failed') OR (p_new_status = 'partial' AND p_remains > 0) OR p_refund_amount > 0 THEN
            
            -- Calculate refund proportions if partial, else full refund
            IF p_new_status = 'partial' AND p_remains > 0 AND v_quantity > 0 THEN
                v_refund_usd := (v_charge_usd * p_remains) / v_quantity;
                v_refund_local := (v_charge_local * p_remains) / v_quantity;
            ELSIF p_refund_amount > 0 AND v_charge_local > 0 THEN
                -- Manual refund amount provided in local currency, calculate USD proportion
                v_refund_local := p_refund_amount;
                v_refund_usd := (v_charge_usd * p_refund_amount) / v_charge_local;
            ELSE
                -- Full refund
                v_refund_usd := v_charge_usd;
                v_refund_local := v_charge_local;
            END IF;

            -- Apply refund to user balance (Always in USD)
            IF v_refund_usd > 0 THEN
                UPDATE public.users
                SET balance = balance + v_refund_usd
                WHERE id = v_user_id;

                -- Record transaction in user currency for their history
                INSERT INTO public.transactions (
                    user_id, type, amount, currency, status, reference, metadata
                ) VALUES (
                    v_user_id, 'refund', v_refund_local, COALESCE(v_currency, 'USD'), 'success', 'REF-' || p_order_id,
                    jsonb_build_object(
                        'order_id', p_order_id, 
                        'reason', p_refund_reason, 
                        'automatic', true,
                        'refund_usd', v_refund_usd,
                        'remains', p_remains
                    )
                );
            END IF;
        END IF;

        IF p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
            PERFORM public.recalculate_service_health(v_service_id);
        END IF;
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;
END $$;
