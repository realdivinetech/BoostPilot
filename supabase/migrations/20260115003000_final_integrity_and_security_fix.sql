-- Migration: Final Integrity, Security, and USD Canonical Balance Fix
-- Date: 2026-01-15
-- Description: Consolidates all critical database logic to ensure USD canonical balance consistency, 
--              data integrity, and robust security via RLS.

-- ============================================================================
-- 1. FUNCTIONS: Consolidate USD Canonical Balance Logic
-- ============================================================================

-- Drop existing functions to avoid parameter name conflicts
DROP FUNCTION IF EXISTS public.increment_balance(UUID, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.decrement_balance(UUID, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.add_funds_with_conversion(UUID, NUMERIC) CASCADE;

-- Safely increment balance (Always USD)
CREATE OR REPLACE FUNCTION public.increment_balance(p_user_id UUID, p_amount_usd NUMERIC)
RETURNS VOID AS $$
BEGIN
    UPDATE public.users 
    SET balance = balance + p_amount_usd,
        updated_at = NOW()
    WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Safely decrement balance (Always USD)
CREATE OR REPLACE FUNCTION public.decrement_balance(p_user_id UUID, p_amount_usd NUMERIC)
RETURNS VOID AS $$
DECLARE
    v_balance NUMERIC;
    v_epsilon NUMERIC := 0.000001;
BEGIN
    UPDATE public.users 
    SET balance = balance - p_amount_usd,
        updated_at = NOW()
    WHERE id = p_user_id
    RETURNING balance INTO v_balance;

    IF v_balance < -v_epsilon THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Consolidate add_funds_with_conversion to always use USD
CREATE OR REPLACE FUNCTION public.add_funds_with_conversion(
    p_user_id UUID,
    p_amount_usd NUMERIC
) RETURNS NUMERIC AS $$
BEGIN
    PERFORM public.increment_balance(p_user_id, p_amount_usd);
    RETURN p_amount_usd;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 2. FUNCTIONS: Update sync_order_status for USD Consistency
-- ============================================================================

DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT, NUMERIC, BOOLEAN) CASCADE;

CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INTEGER,
    p_start_count INTEGER,
    p_refund_amount NUMERIC,     -- Amount in user currency (for history)
    p_refund_reason TEXT,
    p_cost NUMERIC DEFAULT NULL,
    p_is_manual_override BOOLEAN DEFAULT FALSE
)
RETURNS VOID AS $$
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
    -- Get order details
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

    -- Handle refund if status is terminal and failed/partial
    IF (p_new_status IN ('cancelled', 'refunded', 'failed') OR (p_new_status = 'partial' AND p_remains > 0) OR p_refund_amount > 0)
       AND v_old_status NOT IN ('cancelled', 'refunded', 'failed') THEN
        
        -- Calculate refund proportions
        IF p_new_status = 'partial' AND p_remains > 0 AND v_quantity > 0 THEN
            v_refund_usd := (v_charge_usd * p_remains) / v_quantity;
            v_refund_local := (v_charge_local * p_remains) / v_quantity;
        ELSIF p_refund_amount > 0 AND v_charge_local > 0 THEN
            v_refund_local := p_refund_amount;
            v_refund_usd := (v_charge_usd * p_refund_amount) / v_charge_local;
        ELSE
            -- Full refund
            v_refund_usd := v_charge_usd;
            v_refund_local := v_charge_local;
        END IF;

        -- Apply refund to user balance (USD Canonical)
        IF v_refund_usd > 0 THEN
            PERFORM public.increment_balance(v_user_id, v_refund_usd);

            -- Record transaction
            INSERT INTO public.transactions (
                user_id, type, amount, currency, status, reference, metadata
            ) VALUES (
                v_user_id, 'refund', v_refund_local, COALESCE(v_currency, 'USD'), 'success', 'REF-' || p_order_id,
                jsonb_build_object(
                    'order_id', p_order_id, 
                    'reason', p_refund_reason, 
                    'automatic', NOT p_is_manual_override,
                    'refund_usd', v_refund_usd,
                    'remains', p_remains
                )
            );
        END IF;
    END IF;

    -- Health update
    IF p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
        PERFORM public.recalculate_service_health(v_service_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3. TRIGGERS: Fix Stats and Loyalty logic to use charge_usd
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_total_spent_usd NUMERIC(15, 6);
    v_order_count INTEGER;
    v_new_tier public.user_loyalty_tier;
    v_user_id UUID;
BEGIN
    IF (TG_OP = 'DELETE') THEN
        v_user_id := OLD.user_id;
    ELSE
        v_user_id := NEW.user_id;
    END IF;

    -- Calculate total spent net of refunds, using USD values directly
    WITH spent AS (
        SELECT COALESCE(SUM(charge_usd), 0) as gross_spent
        FROM public.orders
        WHERE user_id = v_user_id 
          AND status NOT IN ('cancelled', 'failed', 'refunded')
    ),
    refunds AS (
        SELECT COALESCE(SUM((metadata->>'refund_usd')::NUMERIC), 0) as total_refunds
        FROM public.transactions
        WHERE user_id = v_user_id 
          AND type = 'refund'
          AND status = 'success'
    ),
    counts AS (
        SELECT COUNT(*) as total_orders
        FROM public.orders
        WHERE user_id = v_user_id
    )
    SELECT (spent.gross_spent - refunds.total_refunds), counts.total_orders
    INTO v_total_spent_usd, v_order_count
    FROM spent, refunds, counts;

    -- Tier calculation
    v_new_tier := CASE 
        WHEN v_total_spent_usd >= 1000 THEN 'gold'::public.user_loyalty_tier
        WHEN v_total_spent_usd >= 250 THEN 'silver'::public.user_loyalty_tier
        ELSE 'bronze'::public.user_loyalty_tier
    END;

    UPDATE public.users
    SET 
        total_spent_usd = v_total_spent_usd,
        order_count = v_order_count,
        loyalty_tier = v_new_tier,
        updated_at = NOW()
    WHERE id = v_user_id;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-attach trigger
DROP TRIGGER IF EXISTS tr_update_user_stats ON public.orders;
CREATE TRIGGER tr_update_user_stats
AFTER INSERT OR UPDATE OF status OR DELETE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.update_user_loyalty_and_stats();

-- ============================================================================
-- 4. INTEGRITY: Final Constraints
-- ============================================================================

-- Ensure balance doesn't drop significantly below zero (epsilon handled in function)
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS chk_user_balance_positive;
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS chk_user_balance_min;
ALTER TABLE public.users ADD CONSTRAINT chk_user_balance_min CHECK (balance >= -0.0001);

-- Services integrity
ALTER TABLE public.services DROP CONSTRAINT IF EXISTS chk_service_rates;
ALTER TABLE public.services ADD CONSTRAINT chk_service_rates CHECK (rate_per_1000_base >= 0 AND markup_pct >= 0);

-- Transactions integrity
DO $$ BEGIN
    ALTER TYPE public.transaction_type ADD VALUE 'info';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS chk_transaction_amount;
ALTER TABLE public.transactions ADD CONSTRAINT chk_transaction_amount CHECK (amount <> 0 OR type::text = 'info') NOT VALID;

-- ============================================================================
-- 5. SECURITY: Robust RLS Policies
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- Helper for Admin check
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ORDERS: Users see own, Admins see all
DROP POLICY IF EXISTS "Users can see own orders" ON public.orders;
CREATE POLICY "Users can see own orders" ON public.orders
    FOR SELECT TO authenticated
    USING (auth.uid()::text = user_id::text OR public.is_admin());

-- TRANSACTIONS: Users see own, Admins see all
DROP POLICY IF EXISTS "Users can see own transactions" ON public.transactions;
CREATE POLICY "Users can see own transactions" ON public.transactions
    FOR SELECT TO authenticated
    USING (auth.uid()::text = user_id::text OR public.is_admin());

-- SERVICES/CATEGORIES: Everyone can see active
DROP POLICY IF EXISTS "Anyone can see active services" ON public.services;
CREATE POLICY "Anyone can see active services" ON public.services
    FOR SELECT USING (is_active = true OR public.is_admin());

-- ============================================================================
-- 6. PERFORMANCE: Final Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_orders_status_sync ON public.orders(status, last_sync_at) WHERE status IN ('pending', 'processing', 'in_progress', 'refilling');
CREATE INDEX IF NOT EXISTS idx_transactions_user_type ON public.transactions(user_id, type);
CREATE INDEX IF NOT EXISTS idx_services_popularity ON public.services(popularity DESC) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_users_total_spent ON public.users(total_spent_usd DESC);

-- ============================================================================
-- 7. CLEANUP: Ensure recalculate_stats works for all users
-- ============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_all_user_stats()
RETURNS void AS $$
BEGIN
    UPDATE public.users u
    SET 
        total_spent_usd = s.net_spent,
        order_count = s.order_count,
        loyalty_tier = CASE 
            WHEN s.net_spent >= 1000 THEN 'gold'::public.user_loyalty_tier
            WHEN s.net_spent >= 250 THEN 'silver'::public.user_loyalty_tier
            ELSE 'bronze'::public.user_loyalty_tier
        END
    FROM (
        SELECT 
            u2.id,
            COALESCE((SELECT SUM(charge_usd) FROM public.orders o WHERE o.user_id = u2.id AND o.status NOT IN ('cancelled', 'failed', 'refunded')), 0) -
            COALESCE((SELECT SUM((metadata->>'refund_usd')::NUMERIC) FROM public.transactions t WHERE t.user_id = u2.id AND t.type = 'refund' AND t.status = 'success'), 0) as net_spent,
            (SELECT COUNT(*) FROM public.orders o WHERE o.user_id = u2.id) as order_count
        FROM public.users u2
    ) s
    WHERE u.id = s.id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
