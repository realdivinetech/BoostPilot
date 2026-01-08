-- 1. Add missing indexes for performance
CREATE INDEX IF NOT EXISTS idx_orders_provider_order_id ON public.orders(provider_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_refill_status ON public.orders(refill_status) WHERE refill_status IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transactions_reference ON public.transactions(reference);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- 2. Add refill_id to orders to track the latest refill request
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS refill_id TEXT;

-- 3. Create a robust RPC for syncing order status with atomic refund
CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INT,
    p_start_count INT,
    p_refund_amount NUMERIC,
    p_refund_reason TEXT
)
RETURNS VOID AS $$
DECLARE
    v_old_status public.order_status;
    v_user_id UUID;
    v_currency TEXT;
BEGIN
    -- Get current state and lock the row
    SELECT status, user_id, currency INTO v_old_status, v_user_id, v_currency
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found', p_order_id;
    END IF;

    -- Only update if status changed or it's a terminal update
    UPDATE public.orders
    SET 
        status = p_new_status,
        remaining = p_remains,
        start_count = p_start_count,
        delivered = CASE WHEN p_remains IS NOT NULL THEN quantity - p_remains ELSE delivered END,
        completed_at = CASE WHEN p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN NOW() ELSE completed_at END,
        updated_at = NOW()
    WHERE id = p_order_id;

    -- Handle refund if needed
    IF p_refund_amount > 0 THEN
        -- Increment balance
        UPDATE public.users
        SET balance = balance + p_refund_amount
        WHERE id = v_user_id;

        -- Record transaction
        INSERT INTO public.transactions (
            user_id,
            type,
            amount,
            currency,
            status,
            reference,
            metadata
        ) VALUES (
            v_user_id,
            'refund',
            p_refund_amount,
            v_currency,
            'success',
            'REF-' || p_order_id,
            jsonb_build_object(
                'order_id', p_order_id,
                'reason', p_refund_reason,
                'automatic', true
            )
        );
    END IF;

    -- Recalculate health if terminal
    IF p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
        PERFORM public.recalculate_service_health((SELECT service_id FROM public.orders WHERE id = p_order_id));
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Create RPC for syncing refill status
CREATE OR REPLACE FUNCTION public.sync_refill_status(
    p_order_id UUID,
    p_new_refill_status TEXT
)
RETURNS VOID AS $$
BEGIN
    UPDATE public.orders
    SET 
        refill_status = p_new_refill_status,
        updated_at = NOW()
    WHERE id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Idempotency table for edge functions
CREATE TABLE IF NOT EXISTS public.idempotency_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES public.users(id),
    response_body JSONB,
    status_code INT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_idempotency_key ON public.idempotency_keys(key);

-- 6. Atomic order creation RPC
CREATE OR REPLACE FUNCTION public.create_order_atomic(
    p_user_id UUID,
    p_service_id INT,
    p_quantity INT,
    p_charge NUMERIC,
    p_cost NUMERIC,
    p_currency TEXT,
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
BEGIN
    -- 1. Check and Lock User Balance
    SELECT balance INTO v_user_balance FROM public.users WHERE id = p_user_id FOR UPDATE;
    
    IF v_user_balance < p_charge THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
    END IF;

    -- 2. Deduct Balance
    UPDATE public.users SET balance = balance - p_charge WHERE id = p_user_id;

    -- 3. Create Order Record (pending provider)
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
        details
    ) VALUES (
        p_user_id,
        p_service_id,
        p_link,
        p_quantity,
        'pending',
        p_cost,
        p_charge,
        p_currency,
        p_promo_code,
        p_discount_amount,
        p_drip,
        p_details
    ) RETURNING id INTO v_order_id;

    -- 4. Record Transaction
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
        p_currency,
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
