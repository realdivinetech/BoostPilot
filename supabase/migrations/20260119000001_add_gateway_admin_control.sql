-- Add payment gateway and network admin controls
-- Allows admin to enable/disable networks and gateways, set fees, manage pricing

-- Create enum for payment gateways
CREATE TYPE payment_gateway AS ENUM ('heleket', 'ton', 'ethereum', 'polygon', 'bsc', 'solana');

-- Create enum for gateway status
CREATE TYPE gateway_status AS ENUM ('enabled', 'disabled', 'maintenance', 'beta');

-- Table: payment_gateways
-- Admin control over which payment methods are available
CREATE TABLE IF NOT EXISTS payment_gateways (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Gateway identification
  name payment_gateway NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL, -- "TON Wallet", "Heleket", etc
  description TEXT,
  
  -- Status control
  status gateway_status NOT NULL DEFAULT 'enabled',
  enabled BOOLEAN NOT NULL DEFAULT true, -- Quick enable/disable toggle
  
  -- Fee configuration
  fee_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00, -- 0-100%
  fixed_fee_cents INT DEFAULT 0, -- Fixed fee in cents ($)
  min_transaction_cents INT DEFAULT 100, -- Min $1.00
  max_transaction_cents INT DEFAULT 1000000, -- Max $10,000
  
  -- Pricing and conversion
  markup_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00, -- Markup on rates
  price_refresh_interval INT DEFAULT 300, -- seconds (5 min)
  
  -- Gateway-specific settings
  gateway_config JSONB DEFAULT '{}'::jsonb, -- Network-specific params
  
  -- Display settings
  icon_url VARCHAR(500),
  display_order INT DEFAULT 0,
  show_in_ui BOOLEAN NOT NULL DEFAULT true,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_fee CHECK (fee_percentage >= 0 AND fee_percentage <= 100),
  CONSTRAINT valid_markup CHECK (markup_percentage >= 0 AND markup_percentage <= 100),
  CONSTRAINT valid_amounts CHECK (min_transaction_cents > 0 AND max_transaction_cents >= min_transaction_cents)
);

-- Table: gateway_limits
-- Per-user or per-day limits for each gateway
CREATE TABLE IF NOT EXISTS gateway_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Gateway reference
  gateway_id UUID NOT NULL REFERENCES payment_gateways(id) ON DELETE CASCADE,
  
  -- Global limits
  daily_limit_cents INT NOT NULL DEFAULT 100000000, -- $1,000,000 per day
  monthly_limit_cents INT NOT NULL DEFAULT 1000000000, -- $10,000,000 per month
  transaction_limit_cents INT NOT NULL DEFAULT 1000000, -- $10,000 per transaction
  
  -- Rate limiting
  max_transactions_per_hour INT DEFAULT 100,
  max_transactions_per_day INT DEFAULT 1000,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT unique_gateway_limit UNIQUE(gateway_id)
);

-- Table: gateway_daily_stats
-- Track volume per gateway for monitoring
CREATE TABLE IF NOT EXISTS gateway_daily_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  gateway_id UUID NOT NULL REFERENCES payment_gateways(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  
  -- Statistics
  transaction_count INT DEFAULT 0,
  total_volume_cents INT DEFAULT 0, -- In cents
  failed_count INT DEFAULT 0,
  avg_processing_time_ms INT,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT unique_gateway_date UNIQUE(gateway_id, date)
);

-- Table: gateway_audit_log
-- Track all admin changes to gateway settings
CREATE TABLE IF NOT EXISTS gateway_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Who made the change
  admin_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  
  -- What changed
  gateway_id UUID NOT NULL REFERENCES payment_gateways(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL, -- 'enable', 'disable', 'fee_change', 'limit_change', etc
  
  -- Details of change
  previous_values JSONB,
  new_values JSONB,
  reason TEXT,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT valid_action CHECK (action IN ('enable', 'disable', 'fee_change', 'limit_change', 'config_change', 'maintenance_mode'))
);

-- Insert default gateways
INSERT INTO payment_gateways (name, display_name, description, status, fee_percentage, fixed_fee_cents, display_order, show_in_ui)
VALUES
  ('heleket', 'Bank Transfer (Heleket)', 'Fiat deposit via Heleket gateway', 'enabled', 1.50, 50, 1, true),
  ('ton', 'TON Wallet', 'Direct payment with TON cryptocurrency', 'enabled', 0.50, 0, 2, true),
  ('ethereum', 'Ethereum', 'Payment via Ethereum mainnet', 'disabled', 0.50, 0, 3, false),
  ('polygon', 'Polygon (MATIC)', 'Fast & cheap payments on Polygon', 'disabled', 0.50, 0, 4, false),
  ('bsc', 'BSC (BNB)', 'Payment via Binance Smart Chain', 'disabled', 0.50, 0, 5, false),
  ('solana', 'Solana', 'Ultra-fast payments with Solana', 'disabled', 0.50, 0, 6, false)
ON CONFLICT (name) DO NOTHING;

-- Insert default limits for each gateway
INSERT INTO gateway_limits (gateway_id, daily_limit_cents, monthly_limit_cents, transaction_limit_cents, max_transactions_per_hour, max_transactions_per_day)
SELECT id, 100000000, 1000000000, 1000000, 100, 1000
FROM payment_gateways
ON CONFLICT (gateway_id) DO NOTHING;

-- Create indexes
CREATE INDEX idx_payment_gateways_status ON payment_gateways(status);
CREATE INDEX idx_payment_gateways_enabled ON payment_gateways(enabled);
CREATE INDEX idx_gateway_daily_stats_date ON gateway_daily_stats(date);
CREATE INDEX idx_gateway_audit_log_admin ON gateway_audit_log(admin_id);
CREATE INDEX idx_gateway_audit_log_gateway ON gateway_audit_log(gateway_id);

-- Create view for admin dashboard
CREATE OR REPLACE VIEW gateway_status_view AS
SELECT
  pg.id,
  pg.name,
  pg.display_name,
  pg.status,
  pg.enabled,
  pg.fee_percentage,
  pg.fixed_fee_cents,
  pg.display_order,
  COALESCE(gds.transaction_count, 0) as today_transactions,
  COALESCE(gds.total_volume_cents, 0) as today_volume_usd,
  COALESCE(gds.failed_count, 0) as today_failed,
  gl.daily_limit_cents,
  gl.transaction_limit_cents,
  pg.updated_at
FROM payment_gateways pg
LEFT JOIN gateway_daily_stats gds ON pg.id = gds.gateway_id AND gds.date = CURRENT_DATE
LEFT JOIN gateway_limits gl ON pg.id = gl.gateway_id
ORDER BY pg.display_order;

-- RLS Policies
ALTER TABLE payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE gateway_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE gateway_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE gateway_audit_log ENABLE ROW LEVEL SECURITY;

-- Users can read all enabled gateways
CREATE POLICY "Users can read enabled gateways" ON payment_gateways
  FOR SELECT USING (enabled = true);

-- Only admins can modify gateways
CREATE POLICY "Admins can manage gateways" ON payment_gateways
  FOR ALL USING (check_is_admin());

CREATE POLICY "Admins can manage gateway limits" ON gateway_limits
  FOR ALL USING (check_is_admin());

CREATE POLICY "Admins can manage gateway stats" ON gateway_daily_stats
  FOR ALL USING (check_is_admin());

CREATE POLICY "Users can view gateway audit logs" ON gateway_audit_log
  FOR SELECT USING (check_is_admin());

CREATE POLICY "Admins can create audit logs" ON gateway_audit_log
  FOR INSERT WITH CHECK (check_is_admin());

-- Function to update gateway status and log change
CREATE OR REPLACE FUNCTION update_gateway_status(
  p_gateway_id UUID,
  p_new_status gateway_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS TABLE(success BOOLEAN, message TEXT) AS $$
DECLARE
  v_admin_id UUID;
  v_old_status gateway_status;
BEGIN
  -- Get current admin ID
  v_admin_id := auth.uid();
  
  -- Check if admin
  IF NOT check_is_admin() THEN
    RETURN QUERY SELECT false, 'Unauthorized';
    RETURN;
  END IF;
  
  -- Get old status
  SELECT status INTO v_old_status FROM payment_gateways WHERE id = p_gateway_id;
  
  -- Update status
  UPDATE payment_gateways
  SET status = p_new_status, updated_at = NOW()
  WHERE id = p_gateway_id;
  
  -- Log the change
  INSERT INTO gateway_audit_log (admin_id, gateway_id, action, previous_values, new_values, reason)
  VALUES (v_admin_id, p_gateway_id, 'enable', jsonb_build_object('status', v_old_status), jsonb_build_object('status', p_new_status), p_reason);
  
  RETURN QUERY SELECT true, 'Gateway status updated';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update gateway fees
CREATE OR REPLACE FUNCTION update_gateway_fees(
  p_gateway_id UUID,
  p_fee_percentage DECIMAL,
  p_fixed_fee_cents INT DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS TABLE(success BOOLEAN, message TEXT) AS $$
DECLARE
  v_admin_id UUID;
BEGIN
  v_admin_id := auth.uid();
  
  IF NOT check_is_admin() THEN
    RETURN QUERY SELECT false, 'Unauthorized';
    RETURN;
  END IF;
  
  -- Log the change
  INSERT INTO gateway_audit_log (admin_id, gateway_id, action, previous_values, new_values, reason)
  SELECT v_admin_id, p_gateway_id, 'fee_change',
    jsonb_build_object('fee_percentage', fee_percentage, 'fixed_fee_cents', fixed_fee_cents),
    jsonb_build_object('fee_percentage', p_fee_percentage, 'fixed_fee_cents', COALESCE(p_fixed_fee_cents, fixed_fee_cents)),
    p_reason
  FROM payment_gateways WHERE id = p_gateway_id;
  
  -- Update fees
  UPDATE payment_gateways
  SET
    fee_percentage = p_fee_percentage,
    fixed_fee_cents = COALESCE(p_fixed_fee_cents, fixed_fee_cents),
    updated_at = NOW()
  WHERE id = p_gateway_id;
  
  RETURN QUERY SELECT true, 'Gateway fees updated';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get active gateways for users
CREATE OR REPLACE FUNCTION get_active_gateways()
RETURNS TABLE(
  id UUID,
  name payment_gateway,
  display_name VARCHAR,
  fee_percentage DECIMAL,
  min_transaction DECIMAL,
  max_transaction DECIMAL,
  icon_url VARCHAR
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    pg.id,
    pg.name,
    pg.display_name,
    pg.fee_percentage,
    (pg.min_transaction_cents::DECIMAL / 100),
    (pg.max_transaction_cents::DECIMAL / 100),
    pg.icon_url
  FROM payment_gateways pg
  WHERE pg.enabled = true AND pg.show_in_ui = true
  ORDER BY pg.display_order;
END;
$$ LANGUAGE plpgsql;
