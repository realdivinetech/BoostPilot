-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_cron";
CREATE EXTENSION IF NOT EXISTS "pg_net";

-- Create private schema for internal logs
CREATE SCHEMA IF NOT EXISTS private;

-- ---------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE public.user_loyalty_tier AS ENUM ('bronze', 'silver', 'gold');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.transaction_type AS ENUM ('add_fund', 'order_charge', 'refund', 'adjustment', 'reward');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.transaction_status AS ENUM ('pending', 'success', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.order_status AS ENUM ('pending', 'processing', 'completed', 'partial', 'refunded', 'failed', 'cancelled', 'refilling', 'in_progress', 'awaiting', 'canceled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.ticket_status AS ENUM ('open', 'pending', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.ticket_sender AS ENUM ('user', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.notification_status AS ENUM ('queued', 'sent', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.promo_discount_type AS ENUM ('percent', 'fixed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE public.admin_role AS ENUM ('admin', 'owner', 'moderator');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------
-- 2. Functions
-- ---------------------------------------------------------

-- Auto-update updated_at column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Security Definer: Check if user is admin (non-recursive)
CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Security Definer: Check if user is owner (non-recursive)
CREATE OR REPLACE FUNCTION public.check_is_owner()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admin_roles
        WHERE email = auth.jwt() ->> 'email'
        AND role = 'owner'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Increment User Balance
CREATE OR REPLACE FUNCTION public.increment_balance(p_user_id UUID, p_amount NUMERIC)
RETURNS VOID AS $$
BEGIN
    UPDATE public.users
    SET balance = balance + p_amount
    WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Decrement User Balance
CREATE OR REPLACE FUNCTION public.decrement_balance(p_user_id UUID, p_amount NUMERIC)
RETURNS VOID AS $$
BEGIN
    UPDATE public.users
    SET balance = balance - p_amount
    WHERE id = p_user_id;
    
    IF (SELECT balance FROM public.users WHERE id = p_user_id) < 0 THEN
        RAISE EXCEPTION 'Insufficient balance';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Sync Order Status with Atomic Refund
DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.sync_order_status(UUID, public.order_status, INTEGER, INTEGER, NUMERIC, TEXT, NUMERIC);
CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INTEGER,
    p_start_count INTEGER,
    p_refund_amount NUMERIC,     -- Amount in user currency for manual hint, otherwise calculated from charge_usd
    p_refund_reason TEXT,
    p_cost NUMERIC DEFAULT NULL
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Sync Refill Status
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

-- Atomic Order Creation
DROP FUNCTION IF EXISTS public.create_order_atomic(UUID, INTEGER, INTEGER, NUMERIC, NUMERIC, TEXT, TEXT, JSONB, TEXT, NUMERIC, JSONB);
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
RETURNS UUID AS $$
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
        COALESCE(p_currency, v_user_currency, 'USD'),
        p_promo_code,
        p_discount_amount,
        p_drip,
        p_details,
        CASE WHEN v_has_refill AND v_refill_days > 0 THEN NOW() + (v_refill_days || ' days')::INTERVAL ELSE NULL END
    ) RETURNING id INTO v_order_id;

    RETURN v_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recalculate Service Health
CREATE OR REPLACE FUNCTION public.recalculate_service_health(p_service_id INTEGER)
RETURNS VOID AS $$
DECLARE
    v_avg_completion_time FLOAT;
    v_success_rate FLOAT;
    v_sample_size INTEGER;
    v_health_status TEXT;
BEGIN
    WITH recent_orders AS (
        SELECT 
            status, created_at, completed_at,
            EXTRACT(EPOCH FROM (completed_at - created_at)) / 60 as completion_minutes
        FROM public.orders
        WHERE service_id = p_service_id
        AND status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed')
        ORDER BY created_at DESC
        LIMIT 5
    )
    SELECT 
        AVG(completion_minutes) FILTER (WHERE status = 'completed'),
        (COUNT(*) FILTER (WHERE status = 'completed')::FLOAT / NULLIF(COUNT(*), 0)::FLOAT) * 100,
        COUNT(*)
    INTO v_avg_completion_time, v_success_rate, v_sample_size
    FROM recent_orders;

    IF v_sample_size < 5 THEN v_health_status := 'Unknown';
    ELSIF v_success_rate = 100 THEN v_health_status := 'Good';
    ELSIF v_success_rate >= 60 THEN v_health_status := 'Fair';
    ELSE v_health_status := 'Poor';
    END IF;

    UPDATE public.services
    SET 
        health_status = v_health_status,
        health_metrics = jsonb_build_object(
            'avg_completion_time', COALESCE(v_avg_completion_time, 0),
            'success_rate', COALESCE(v_success_rate, 0),
            'sample_size', v_sample_size,
            'last_updated', NOW()
        )
    WHERE id = p_service_id;
END;
$$ LANGUAGE plpgsql;

-- Referral Leaderboard
CREATE OR REPLACE FUNCTION public.get_referral_leaderboard(limit_count INTEGER DEFAULT 5)
RETURNS TABLE (
    user_id UUID,
    username TEXT,
    first_name TEXT,
    photo_url TEXT,
    referral_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id as user_id, u.username,
        COALESCE(u.first_name, 'Pilot') as first_name,
        COALESCE(u.photo_url, '') as photo_url,
        COUNT(r.id)::BIGINT as referral_count
    FROM public.users u
    LEFT JOIN public.users r ON r.referred_by = u.id
    GROUP BY u.id
    HAVING COUNT(r.id) > 0
    ORDER BY referral_count DESC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Loyalty and Stats Update Trigger
DROP FUNCTION IF EXISTS public.update_user_loyalty_and_stats() CASCADE;
CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_cost_usd NUMERIC;
    v_total_spent_usd NUMERIC;
    v_new_tier public.user_loyalty_tier;
    v_refund_usd NUMERIC := 0;
    v_currency TEXT;
    v_referred_by UUID;
BEGIN
    v_currency := COALESCE(NEW.currency, 'USD');

    -- 1. Calculate USD equivalent of what the user was charged
    IF v_currency = 'USD' THEN
        v_cost_usd := NEW.charge;
    ELSE
        -- NEW.charge is in user currency, convert back to USD using the rate
        SELECT (NEW.charge / NULLIF(rate, 0)) INTO v_cost_usd 
        FROM public.fx_rates 
        WHERE target_currency = v_currency 
        LIMIT 1;
    END IF;
    
    -- Ensure we have a valid cost
    v_cost_usd := COALESCE(v_cost_usd, 0);

    -- 2. Handle INSERT (New Order)
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.users
        SET 
            spent_balance = spent_balance + v_cost_usd,
            total_spent_usd = total_spent_usd + v_cost_usd
        WHERE id = NEW.user_id
        RETURNING total_spent_usd, referred_by INTO v_total_spent_usd, v_referred_by;
        
        -- Referral Bonus Logic (Awarded on Order Placement/Charge)
        IF v_referred_by IS NOT NULL AND v_cost_usd > 0 THEN
            DECLARE
                v_bonus_type TEXT;
                v_bonus_value NUMERIC;
                v_referral_config JSONB;
            BEGIN
                -- 1. Try to get user-specific referral config
                SELECT bonus_type, bonus_value INTO v_bonus_type, v_bonus_value
                FROM public.referrals 
                WHERE owner_user_id = v_referred_by AND active = true 
                LIMIT 1;

                -- 2. Fallback to global config if not found
                IF v_bonus_type IS NULL THEN
                    SELECT value INTO v_referral_config FROM public.settings WHERE key = 'referral_config';
                    IF v_referral_config IS NOT NULL THEN
                        v_bonus_type := v_referral_config->>'bonus_type';
                        v_bonus_value := (v_referral_config->>'bonus_value')::NUMERIC;
                    END IF;
                END IF;

                IF v_bonus_value > 0 THEN
                    DECLARE
                        v_bonus_amount_usd NUMERIC;
                        v_min_order NUMERIC := 0;
                    BEGIN
                        -- Check minimum order requirement
                        IF v_referral_config IS NOT NULL AND v_referral_config ? 'min_order_for_bonus' THEN
                            v_min_order := (v_referral_config->>'min_order_for_bonus')::NUMERIC;
                        END IF;

                        IF v_cost_usd >= v_min_order THEN
                            IF v_bonus_type = 'percentage' THEN
                                v_bonus_amount_usd := (v_bonus_value / 100) * v_cost_usd;
                            ELSE
                                -- For fixed bonus, we only award it once (on first order)
                                IF (v_total_spent_usd - v_cost_usd) <= 0 THEN
                                    v_bonus_amount_usd := v_bonus_value;
                                ELSE
                                    v_bonus_amount_usd := 0;
                                END IF;
                            END IF;

                            IF v_bonus_amount_usd > 0 THEN
                                -- Award Bonus
                                PERFORM public.increment_balance(v_referred_by, v_bonus_amount_usd);

                                -- Log Transaction
                                INSERT INTO public.transactions (user_id, type, amount, currency, status, reference, metadata)
                                VALUES (
                                    v_referred_by, 
                                    'reward', 
                                    v_bonus_amount_usd, 
                                    'USD', 
                                    'success', 
                                    'REF-' || NEW.user_id || '-' || NEW.id,
                                    jsonb_build_object('reason', 'Referral Commission', 'referee_id', NEW.user_id, 'order_id', NEW.id)
                                );
                            END IF;
                        END IF;
                    END;
                END IF;
            END;
        END IF;
    
    -- 3. Handle UPDATE (Status Change)
    ELSIF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status) THEN
        -- If status moves to a terminal "unspent" state, subtract from totals
        IF NEW.status IN ('cancelled', 'failed', 'refunded') THEN
            -- Calculate the USD equivalent of the refund
            SELECT SUM(
                CASE 
                    WHEN t.currency = 'USD' THEN t.amount
                    ELSE (t.amount / NULLIF((SELECT rate FROM public.fx_rates f WHERE f.target_currency = t.currency LIMIT 1), 0))
                END
            ) INTO v_refund_usd
            FROM public.transactions t
            WHERE t.metadata->>'order_id' = NEW.id::text AND t.type = 'refund';
            
            v_refund_usd := COALESCE(v_refund_usd, 0);

            UPDATE public.users
            SET 
                spent_balance = GREATEST(0, spent_balance - v_refund_usd),
                total_spent_usd = GREATEST(0, total_spent_usd - v_refund_usd)
            WHERE id = NEW.user_id
            RETURNING total_spent_usd INTO v_total_spent_usd;
        END IF;
    END IF;

    -- 4. Determine and Update Tier
    IF v_total_spent_usd IS NOT NULL THEN
        IF v_total_spent_usd >= 500 THEN
            v_new_tier := 'gold';
        ELSIF v_total_spent_usd >= 100 THEN
            v_new_tier := 'silver';
        ELSE
            v_new_tier := 'bronze';
        END IF;

        UPDATE public.users SET loyalty_tier = v_new_tier WHERE id = NEW.user_id AND loyalty_tier <> v_new_tier;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Notification on order status change
CREATE OR REPLACE FUNCTION public.on_order_status_change_notify()
RETURNS TRIGGER AS $$
DECLARE
    v_service_name TEXT;
BEGIN
    -- Only notify if status has changed or it's a new order
    IF (TG_OP = 'INSERT' OR (OLD.status IS DISTINCT FROM NEW.status)) THEN
        -- Check if a notification for this order and status already exists (to prevent duplicates)
        IF NOT EXISTS (
            SELECT 1 FROM public.notifications 
            WHERE user_id = NEW.user_id 
            AND type = 'order_status' 
            AND (payload->>'order_id')::uuid = NEW.id 
            AND payload->>'status' = NEW.status
            AND created_at > NOW() - INTERVAL '1 minute'
        ) THEN
            -- Fetch service name
            SELECT name INTO v_service_name FROM public.services WHERE id = NEW.service_id;
            
            -- Insert into notifications table
            INSERT INTO public.notifications (
                user_id,
                type,
                payload,
                status
            ) VALUES (
                NEW.user_id,
                'order_status',
                jsonb_build_object(
                    'order_id', NEW.id,
                    'status', NEW.status,
                    'service_name', COALESCE(v_service_name, 'Service'),
                    'quantity', NEW.quantity,
                    'charge', NEW.charge,
                    'currency', NEW.currency
                ),
                'queued'
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ---------------------------------------------------------
-- 3. Views
-- ---------------------------------------------------------

-- Comprehensive user referral statistics
CREATE OR REPLACE VIEW public.user_referral_stats AS
SELECT 
    u.id AS user_id,
    COUNT(r.id) AS referral_count,
    COALESCE(SUM(r.total_spent_usd), 0) AS total_referral_invested_usd
FROM 
    public.users u
LEFT JOIN 
    public.users r ON r.referred_by = u.id
GROUP BY 
    u.id;

-- ---------------------------------------------------------
-- 4. Tables
-- ---------------------------------------------------------

-- Platforms
CREATE TABLE public.platforms (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Categories
CREATE TABLE public.categories (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    platform_id INTEGER REFERENCES public.platforms(id) ON DELETE CASCADE,
    icon TEXT,
    sort_order INTEGER DEFAULT 0,
    default_sort TEXT DEFAULT 'id',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Providers
CREATE TABLE public.providers (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    api_url TEXT NOT NULL,
    api_key TEXT,
    status TEXT DEFAULT 'active',
    latency_ms INTEGER DEFAULT 0,
    error_rate NUMERIC(5, 2) DEFAULT 0.00,
    metadata JSONB DEFAULT '{}'::jsonb,
    balance NUMERIC(15, 2) DEFAULT 0.00,
    balance_currency TEXT DEFAULT 'USD',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Services
CREATE TABLE public.services (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    category_id INTEGER REFERENCES public.categories(id) ON DELETE CASCADE,
    rate_per_1000_base NUMERIC(15, 4) NOT NULL,
    min_qty INTEGER NOT NULL DEFAULT 10,
    max_qty INTEGER NOT NULL DEFAULT 10000,
    provider_id INTEGER REFERENCES public.providers(id) ON DELETE SET NULL,
    provider_service_id TEXT NOT NULL,
    markup_pct NUMERIC(5, 2) DEFAULT 0.00,
    tier_discounts JSONB DEFAULT '{}'::jsonb,
    currency_overrides JSONB DEFAULT '{}'::jsonb,
    eta_hint TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    description TEXT,
    type TEXT DEFAULT 'Default',
    extra_parameters JSONB DEFAULT '{}'::jsonb,
    field_labels JSONB DEFAULT '{}'::jsonb,
    field_descriptions JSONB DEFAULT '{}'::jsonb,
    required_fields TEXT[] DEFAULT '{}'::text[],
    health_status TEXT DEFAULT 'Unknown',
    health_metrics JSONB DEFAULT '{"avg_completion_time": 0, "success_rate": 0, "sample_size": 0}'::JSONB,
    has_refill BOOLEAN DEFAULT FALSE,
    refill_days INTEGER DEFAULT 0,
    is_price_locked BOOLEAN DEFAULT FALSE,
    has_cancel BOOLEAN DEFAULT FALSE,
    has_drip BOOLEAN DEFAULT FALSE,
    popularity INTEGER DEFAULT 0,
    icon TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users
CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    telegram_id BIGINT UNIQUE NOT NULL,
    username TEXT,
    email TEXT,
    email_verified BOOLEAN DEFAULT FALSE,
    currency TEXT DEFAULT 'USD',
    balance NUMERIC(15, 2) DEFAULT 0.00 CHECK (balance >= 0),
    loyalty_tier public.user_loyalty_tier DEFAULT 'bronze',
    referral_code TEXT UNIQUE,
    referred_by UUID REFERENCES public.users(id),
    is_blocked BOOLEAN DEFAULT FALSE,
    risk_score INTEGER DEFAULT 0,
    kyc_status TEXT DEFAULT 'none',
    first_name TEXT,
    last_name TEXT,
    last_seen TIMESTAMPTZ,
    spent_balance NUMERIC(15, 2) DEFAULT 0.00,
    photo_url TEXT,
    total_spent_usd NUMERIC(15, 2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transactions
CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) NOT NULL,
    type public.transaction_type NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    currency TEXT NOT NULL,
    reference TEXT,
    status public.transaction_status DEFAULT 'pending',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders
CREATE TABLE public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) NOT NULL,
    service_id INTEGER REFERENCES public.services(id) NOT NULL,
    link TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    status public.order_status DEFAULT 'pending',
    provider_order_id TEXT,
    cost NUMERIC(15, 6) NOT NULL,
    currency TEXT NOT NULL,
    drip JSONB,
    schedule_at TIMESTAMPTZ,
    delivered INTEGER DEFAULT 0,
    remaining INTEGER DEFAULT 0,
    notes TEXT,
    promo_code TEXT,
    discount_amount NUMERIC(15, 6) DEFAULT 0.00,
    details JSONB DEFAULT '{}'::jsonb,
    start_count INTEGER DEFAULT 0,
    charge NUMERIC(15, 6) DEFAULT 0.00,
    charge_usd NUMERIC(15, 6) DEFAULT 0.00,
    completed_at TIMESTAMPTZ,
    refill_status TEXT,
    refill_expiry TIMESTAMPTZ,
    refill_history JSONB DEFAULT '[]'::jsonb,
    is_manual_override BOOLEAN DEFAULT FALSE,
    last_sync_at TIMESTAMPTZ,
    refill_id TEXT,
    provider_id INTEGER REFERENCES public.providers(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Order Audit Logs
CREATE TABLE public.order_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    admin_id UUID REFERENCES auth.users(id),
    old_status public.order_status,
    new_status public.order_status,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Promos
CREATE TABLE public.promos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,
    type public.promo_discount_type NOT NULL,
    discount_value NUMERIC(15, 6) NOT NULL,
    min_order_amount NUMERIC(15, 6) DEFAULT 0.00,
    max_uses INTEGER,
    current_uses INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Promo Usages
CREATE TABLE public.promo_usages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    promo_id UUID REFERENCES public.promos(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Favorites
CREATE TABLE public.favorites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES public.services(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, service_id)
);

-- Admin Roles
CREATE TABLE public.admin_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    role public.admin_role NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Announcements
CREATE TABLE public.announcements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT DEFAULT 'info',
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- FX Rates
CREATE TABLE public.fx_rates (
    id SERIAL PRIMARY KEY,
    source_currency TEXT DEFAULT 'USD',
    target_currency TEXT UNIQUE NOT NULL,
    rate NUMERIC(15, 6) NOT NULL,
    is_manual BOOLEAN DEFAULT FALSE,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- Referrals
CREATE TABLE public.referrals (
    code TEXT PRIMARY KEY,
    owner_user_id UUID REFERENCES public.users(id) NOT NULL,
    bonus_type TEXT, -- e.g., 'percentage', 'fixed'
    bonus_value NUMERIC(15, 2),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Settings
CREATE TABLE public.settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Idempotency Keys
CREATE TABLE public.idempotency_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES public.users(id),
    response_body JSONB,
    status_code INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_idempotency_key ON public.idempotency_keys(key);

-- Provider Balances
CREATE TABLE public.provider_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id INTEGER REFERENCES public.providers(id) ON DELETE CASCADE,
    balance NUMERIC(15, 2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    fetched_at TIMESTAMPTZ DEFAULT NOW()
);

-- Media Library
CREATE TABLE public.media_library (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_type TEXT,
    file_size INTEGER,
    width INTEGER,
    height INTEGER,
    alt_text TEXT,
    uploaded_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tickets
CREATE TABLE public.tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    status public.ticket_status DEFAULT 'open',
    priority TEXT DEFAULT 'normal',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ticket Messages
CREATE TABLE public.ticket_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
    sender public.ticket_sender NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audit Logs (General)
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_type TEXT,
    actor_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    before_state JSONB,
    after_state JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notifications
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    status public.notification_status DEFAULT 'queued',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Provider Logs (Private)
CREATE TABLE private.provider_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    provider_id INTEGER REFERENCES public.providers(id) ON DELETE CASCADE,
    request JSONB,
    response JSONB,
    status_code INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ---------------------------------------------------------
-- 5. Indexes
-- ---------------------------------------------------------
CREATE INDEX idx_transactions_user_created ON public.transactions(user_id, created_at);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_user_created ON public.orders(user_id, created_at);
CREATE INDEX idx_orders_provider_order_id ON public.orders(provider_order_id);
CREATE INDEX idx_orders_refill_status ON public.orders(refill_status) WHERE refill_status IS NOT NULL;
CREATE INDEX idx_transactions_reference ON public.transactions(reference);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_platforms_sort_order ON public.platforms(sort_order);
CREATE INDEX idx_categories_sort_order ON public.categories(sort_order);
CREATE INDEX idx_services_sort_order ON public.services(sort_order);
CREATE INDEX idx_provider_balances_provider_id ON public.provider_balances(provider_id);
CREATE INDEX idx_provider_balances_fetched_at ON public.provider_balances(fetched_at);

-- ---------------------------------------------------------
-- 6. Triggers
-- ---------------------------------------------------------
CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trigger_update_user_loyalty_and_stats
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_loyalty_and_stats();

CREATE TRIGGER trigger_order_status_change_notify
    AFTER INSERT OR UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.on_order_status_change_notify();

-- ---------------------------------------------------------
-- 7. RLS Policies
-- ---------------------------------------------------------

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_usages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fx_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Admin Roles Policies (Non-recursive)
CREATE POLICY "admin_roles_select" ON public.admin_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin_roles_insert" ON public.admin_roles FOR INSERT TO authenticated WITH CHECK (public.check_is_owner());
CREATE POLICY "admin_roles_update" ON public.admin_roles FOR UPDATE TO authenticated USING (public.check_is_owner()) WITH CHECK (public.check_is_owner());
CREATE POLICY "admin_roles_delete" ON public.admin_roles FOR DELETE TO authenticated USING (public.check_is_owner());

-- Users Policies
CREATE POLICY "Users can view own data" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Admins can manage users" ON public.users FOR ALL TO authenticated USING (public.check_is_admin());

-- Platforms & Categories Policies
CREATE POLICY "Public can view platforms" ON public.platforms FOR SELECT USING (true);
CREATE POLICY "Admins can manage platforms" ON public.platforms FOR ALL TO authenticated USING (public.check_is_admin());
CREATE POLICY "Public can view categories" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Admins can manage categories" ON public.categories FOR ALL TO authenticated USING (public.check_is_admin());

-- Services Policies
CREATE POLICY "Public can view active services" ON public.services FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage services" ON public.services FOR ALL TO authenticated USING (public.check_is_admin());

-- Orders Policies
CREATE POLICY "Users can view own orders" ON public.orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create orders" ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage orders" ON public.orders FOR ALL TO authenticated USING (public.check_is_admin());

-- Settings & FX Rates Policies
CREATE POLICY "settings_select" ON public.settings FOR SELECT USING (true);
CREATE POLICY "settings_manage" ON public.settings FOR ALL TO authenticated USING (public.check_is_admin());
CREATE POLICY "fx_rates_select" ON public.fx_rates FOR SELECT USING (true);
CREATE POLICY "fx_rates_manage" ON public.fx_rates FOR ALL TO authenticated USING (public.check_is_admin());

-- Referrals Policies
CREATE POLICY "Users can view own referrals" ON public.referrals FOR SELECT USING (auth.uid() = owner_user_id);
CREATE POLICY "Admins can manage referrals" ON public.referrals FOR ALL TO authenticated USING (public.check_is_admin());

-- Media Library Policies
CREATE POLICY "Public can view media" ON public.media_library FOR SELECT USING (true);
CREATE POLICY "Admins can manage media" ON public.media_library FOR ALL TO authenticated USING (public.check_is_admin());

-- Other Admin-only Tables
CREATE POLICY "Admins manage providers" ON public.providers FOR ALL TO authenticated USING (public.check_is_admin());
CREATE POLICY "Admins manage promos" ON public.promos FOR ALL TO authenticated USING (public.check_is_admin());
CREATE POLICY "Admins view audit logs" ON public.audit_logs FOR SELECT TO authenticated USING (public.check_is_admin());
CREATE POLICY "Admins view provider balances" ON public.provider_balances FOR SELECT TO authenticated USING (public.check_is_admin());

-- Announcements Policies
CREATE POLICY "Public can view active announcements" ON public.announcements FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage announcements" ON public.announcements FOR ALL TO authenticated USING (public.check_is_admin());

-- Tickets & Messages Policies
CREATE POLICY "Users can view own tickets" ON public.tickets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create tickets" ON public.tickets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage tickets" ON public.tickets FOR ALL TO authenticated USING (public.check_is_admin());

CREATE POLICY "Users can view messages of own tickets" ON public.ticket_messages FOR SELECT USING (EXISTS (SELECT 1 FROM public.tickets WHERE id = ticket_id AND user_id = auth.uid()));
CREATE POLICY "Users can create messages for own tickets" ON public.ticket_messages FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.tickets WHERE id = ticket_id AND user_id = auth.uid()));
CREATE POLICY "Admins can manage ticket_messages" ON public.ticket_messages FOR ALL TO authenticated USING (public.check_is_admin());

-- Transactions Policies
CREATE POLICY "Users can view own transactions" ON public.transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage transactions" ON public.transactions FOR ALL TO authenticated USING (public.check_is_admin());

-- Favorites Policies
CREATE POLICY "Users can manage own favorites" ON public.favorites FOR ALL USING (auth.uid() = user_id);

-- Promo Usages Policies
CREATE POLICY "Users can view own promo usages" ON public.promo_usages FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all promo usages" ON public.promo_usages FOR SELECT TO authenticated USING (public.check_is_admin());

-- Notifications Policies
CREATE POLICY "Users can view own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own notifications" ON public.notifications FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage notifications" ON public.notifications FOR ALL TO authenticated USING (public.check_is_admin());

-- Order Audit Logs Policies
CREATE POLICY "Admins can view order audit logs" ON public.order_audit_logs FOR SELECT TO authenticated USING (public.check_is_admin());

-- Idempotency Keys Policies
CREATE POLICY "Users can manage own idempotency keys" ON public.idempotency_keys FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all idempotency keys" ON public.idempotency_keys FOR SELECT TO authenticated USING (public.check_is_admin());

-- ---------------------------------------------------------
-- 8. Seed Data
-- ---------------------------------------------------------
INSERT INTO public.admin_roles (email, role) VALUES ('divinefavourdamilare2019@gmail.com', 'owner') ON CONFLICT (email) DO NOTHING;

INSERT INTO public.settings (key, value, description) VALUES 
('global_config', '{"maintenance_mode": false, "min_deposit_ngn": 1000}'::jsonb, 'Global system configuration'),
('gateways', '{"heleket": {"enabled": true, "name": "Heleket"}}'::jsonb, 'Payment gateway configurations'),
('referral_config', '{"commission_pct": 10.0, "bonus_type": "percentage", "bonus_value": 10.0, "min_order_for_bonus": 0.0}'::jsonb, 'Global referral program configuration')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.fx_rates (target_currency, rate, is_manual) VALUES 
('NGN', 1500.00, false),
('EUR', 0.92, false)
ON CONFLICT (target_currency) DO NOTHING;

-- ---------------------------------------------------------
-- 9. Cron Schedules (Supabase Specific)
-- ---------------------------------------------------------

-- Schedule the order sync to run every minute
SELECT cron.schedule(
    'sync-orders-every-minute',
    '* * * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_orders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);

-- Schedule the service sync to run every 6 hours
SELECT cron.schedule(
    'sync-services-every-6-hours',
    '0 */6 * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_services',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);

-- Schedule the provider balance sync to run every hour
SELECT cron.schedule(
    'sync-balances-every-hour',
    '0 * * * *',
    $$
    SELECT
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_balances',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := '{}'
      )
    $$
);
