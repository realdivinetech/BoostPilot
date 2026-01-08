-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create private schema for internal logs
CREATE SCHEMA IF NOT EXISTS private;

-- Enums
CREATE TYPE public.user_loyalty_tier AS ENUM ('bronze', 'silver', 'gold');
CREATE TYPE public.transaction_type AS ENUM ('add_fund', 'order_charge', 'refund', 'adjustment', 'reward');
CREATE TYPE public.transaction_status AS ENUM ('pending', 'success', 'failed');
CREATE TYPE public.order_status AS ENUM ('pending', 'processing', 'completed', 'partial', 'refunded', 'failed', 'cancelled');
CREATE TYPE public.ticket_status AS ENUM ('open', 'pending', 'closed');
CREATE TYPE public.ticket_sender AS ENUM ('user', 'admin');
CREATE TYPE public.notification_status AS ENUM ('queued', 'sent', 'failed');
CREATE TYPE public.promo_discount_type AS ENUM ('percent', 'fixed');

-- 1. Users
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
    risk_score INT DEFAULT 0,
    kyc_status TEXT DEFAULT 'none',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Providers
CREATE TABLE public.providers (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    api_url TEXT NOT NULL,
    api_key TEXT, -- Stored securely, ideally encrypted or handled in env vars, but schema asks for it.
    status TEXT DEFAULT 'active', -- active, degraded, down
    latency_ms INT DEFAULT 0,
    error_rate NUMERIC(5, 2) DEFAULT 0.00,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Services
CREATE TABLE public.services (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    rate_per_1000_base NUMERIC(15, 4) NOT NULL, -- USD
    min_qty INT NOT NULL DEFAULT 10,
    max_qty INT NOT NULL DEFAULT 10000,
    provider_id INT REFERENCES public.providers(id),
    provider_service_id TEXT NOT NULL,
    markup_pct NUMERIC(5, 2) DEFAULT 0.00,
    tier_discounts JSONB DEFAULT '{}'::jsonb,
    currency_overrides JSONB DEFAULT '{}'::jsonb,
    eta_hint TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Transactions
CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) NOT NULL,
    type public.transaction_type NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    currency TEXT NOT NULL,
    reference TEXT, -- Payment gateway reference or internal ref
    status public.transaction_status DEFAULT 'pending',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_transactions_user_created ON public.transactions(user_id, created_at);

-- 5. Orders
CREATE TABLE public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) NOT NULL,
    service_id INT REFERENCES public.services(id) NOT NULL,
    link TEXT NOT NULL,
    quantity INT NOT NULL,
    status public.order_status DEFAULT 'pending',
    provider_order_id TEXT,
    cost NUMERIC(15, 2) NOT NULL,
    currency TEXT NOT NULL,
    drip JSONB,
    schedule_at TIMESTAMPTZ,
    delivered INT DEFAULT 0,
    remaining INT DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_user_created ON public.orders(user_id, created_at);

-- 6. Tickets
CREATE TABLE public.tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) NOT NULL,
    subject TEXT NOT NULL,
    status public.ticket_status DEFAULT 'open',
    priority TEXT DEFAULT 'normal',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Ticket Messages
CREATE TABLE public.ticket_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE NOT NULL,
    sender public.ticket_sender NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Promos
CREATE TABLE public.promos (
    code TEXT PRIMARY KEY,
    discount_type public.promo_discount_type NOT NULL,
    value NUMERIC(15, 2) NOT NULL,
    max_uses INT,
    per_user_limit INT DEFAULT 1,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Referrals
CREATE TABLE public.referrals (
    code TEXT PRIMARY KEY,
    owner_user_id UUID REFERENCES public.users(id) NOT NULL,
    bonus_type TEXT, -- e.g., 'percentage', 'fixed'
    bonus_value NUMERIC(15, 2),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. FX Rates
CREATE TABLE public.fx_rates (
    id SERIAL PRIMARY KEY,
    base_currency TEXT DEFAULT 'USD',
    target_currency TEXT NOT NULL,
    rate NUMERIC(15, 6) NOT NULL,
    spread_pct NUMERIC(5, 2) DEFAULT 0.00,
    source TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
-- Seed basic rates
INSERT INTO public.fx_rates (target_currency, rate, spread_pct) VALUES 
('NGN', 1500.00, 2.0), 
('EUR', 0.92, 0.0);

-- 11. Idempotency
CREATE TABLE public.idempotency (
    key TEXT PRIMARY KEY,
    scope TEXT,
    entity_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Audit Logs
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_type TEXT, -- 'admin', 'bot', 'system'
    actor_id TEXT, -- could be UUID or system name
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    before_state JSONB,
    after_state JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. Notifications
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) NOT NULL,
    type TEXT NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    status public.notification_status DEFAULT 'queued',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. Provider Logs (Private Schema)
CREATE TABLE private.provider_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id),
    provider_id INT REFERENCES public.providers(id),
    request JSONB,
    response JSONB,
    status_code INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. Settings
CREATE TABLE public.settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    description TEXT
);
-- Seed default settings
INSERT INTO public.settings (key, value) VALUES 
('global_config', '{"maintenance_mode": false, "min_deposit_ngn": 1000}'::jsonb);


-- Functions & Triggers

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- RPC: Increment Balance
CREATE OR REPLACE FUNCTION increment_balance(p_user_id UUID, p_amount NUMERIC)
RETURNS VOID AS $$
BEGIN
    UPDATE public.users
    SET balance = balance + p_amount
    WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: Decrement Balance
CREATE OR REPLACE FUNCTION decrement_balance(p_user_id UUID, p_amount NUMERIC)
RETURNS VOID AS $$
BEGIN
    UPDATE public.users
    SET balance = balance - p_amount
    WHERE id = p_user_id;
    
    -- Check for negative balance (redundant due to constraint, but good for error message)
    IF (SELECT balance FROM public.users WHERE id = p_user_id) < 0 THEN
        RAISE EXCEPTION 'Insufficient balance';
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Policies (Users can only see their own data)
-- Admin policies would be handled by a service_role key or specific admin claims in a real scenario.
-- Here we assume the bot uses a service role or the user authenticates via custom JWT. 
-- Since it's a Telegram bot, the bot backend (Edge Functions/Python) will likely use the Service Role Key to bypass RLS for writing, 
-- and maybe mint tokens for users if they were to use a frontend, but for a bot, the bot acts as the user agent.
-- However, if we want to enforce RLS, we need to ensure the `auth.uid()` matches.

-- For simplicity in this "Bot + Admin" architecture:
-- The Bot (Python) uses Service Role -> Full Access.
-- The Admin Dashboard uses Service Role or an Admin authenticated user -> Full Access.
-- If we were to give users a web dashboard, these policies would be critical.

CREATE POLICY "Users can view own profile" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can view own transactions" ON public.transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can view own orders" ON public.orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can view own tickets" ON public.tickets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can view own ticket messages" ON public.ticket_messages FOR SELECT USING (
    ticket_id IN (SELECT id FROM public.tickets WHERE user_id = auth.uid())
);
CREATE POLICY "Users can view own notifications" ON public.notifications FOR SELECT USING (auth.uid() = user_id);

-- Services and Promos are public readable
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read services" ON public.services FOR SELECT USING (true);

ALTER TABLE public.promos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read promos" ON public.promos FOR SELECT USING (true);

-- Grant usage on private schema to service role (default is usually yes, but good to be explicit if needed)
GRANT USAGE ON SCHEMA private TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA private TO service_role;
