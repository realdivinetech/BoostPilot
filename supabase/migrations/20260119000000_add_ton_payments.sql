-- Add TON Payment Support to BoostPilot
-- Supports TON and multi-network crypto payments

-- Create enum for crypto payment networks
CREATE TYPE crypto_network AS ENUM ('ton', 'ethereum', 'polygon', 'bsc', 'solana');

-- Create enum for payment status
CREATE TYPE crypto_payment_status AS ENUM ('pending', 'verifying', 'confirmed', 'failed', 'expired');

-- Table: crypto_payments
-- Tracks all cryptocurrency transactions (TON, ETH, etc.)
CREATE TABLE IF NOT EXISTS crypto_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Payment details
  network crypto_network NOT NULL DEFAULT 'ton',
  transaction_hash TEXT NOT NULL UNIQUE, -- Blockchain tx hash
  status crypto_payment_status NOT NULL DEFAULT 'pending',
  
  -- Amount tracking (always in USD internally)
  amount_usd DECIMAL(12, 2) NOT NULL,
  amount_crypto DECIMAL(20, 8) NOT NULL, -- Amount in native token
  crypto_symbol VARCHAR(10) NOT NULL, -- TON, ETH, SOL, MATIC, BNB
  crypto_price DECIMAL(18, 8) NOT NULL, -- Price at time of payment
  
  -- Blockchain details
  from_address TEXT NOT NULL, -- Sender wallet
  to_address TEXT NOT NULL, -- Our receiving wallet
  block_number BIGINT,
  block_timestamp TIMESTAMP,
  
  -- Verification metadata
  verification_attempts INT DEFAULT 0,
  last_verification_at TIMESTAMP,
  verified_at TIMESTAMP,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Metadata (for extensibility)
  metadata JSONB DEFAULT '{}'::jsonb,
  
  CONSTRAINT valid_amounts CHECK (amount_usd > 0 AND amount_crypto > 0),
  CONSTRAINT valid_price CHECK (crypto_price > 0)
);

-- Table: crypto_payment_settings
-- Admin configuration for crypto payments
CREATE TABLE IF NOT EXISTS crypto_payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Network configuration
  network crypto_network NOT NULL,
  enabled BOOLEAN DEFAULT true,
  
  -- Wallet address for receiving payments
  wallet_address TEXT NOT NULL,
  
  -- Network-specific settings
  min_amount_usd DECIMAL(10, 2) DEFAULT 1.00,
  max_amount_usd DECIMAL(12, 2) DEFAULT 10000.00,
  confirmation_depth INT DEFAULT 1, -- How many blocks to wait
  
  -- API configuration
  api_key TEXT, -- Encrypted in production
  rpc_endpoint TEXT,
  
  -- Pricing settings
  enable_dynamic_pricing BOOLEAN DEFAULT true,
  price_source VARCHAR(50) DEFAULT 'coingecko', -- coingecko, binance, etc
  price_refresh_interval INT DEFAULT 30, -- seconds
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  metadata JSONB DEFAULT '{}'::jsonb,
  
  CONSTRAINT unique_network_setting UNIQUE(network),
  CONSTRAINT valid_amounts CHECK (min_amount_usd > 0 AND max_amount_usd > min_amount_usd)
);

-- Table: crypto_price_cache
-- Cache crypto prices to reduce API calls
CREATE TABLE IF NOT EXISTS crypto_price_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol VARCHAR(10) NOT NULL,
  usd_price DECIMAL(18, 8) NOT NULL,
  source VARCHAR(50) NOT NULL,
  cached_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE,
  
  CONSTRAINT unique_symbol_source UNIQUE(symbol, source)
);

-- Indexes for performance
CREATE INDEX idx_crypto_payments_user_id ON crypto_payments(user_id);
CREATE INDEX idx_crypto_payments_network ON crypto_payments(network);
CREATE INDEX idx_crypto_payments_status ON crypto_payments(status);
CREATE INDEX idx_crypto_payments_tx_hash ON crypto_payments(transaction_hash);
CREATE INDEX idx_crypto_payments_created_at ON crypto_payments(created_at DESC);
CREATE INDEX idx_crypto_payments_verified_at ON crypto_payments(verified_at DESC);

CREATE INDEX idx_crypto_price_cache_symbol ON crypto_price_cache(symbol);
CREATE INDEX idx_crypto_price_cache_expires ON crypto_price_cache(expires_at);

-- View: crypto_payments_summary
-- Summary view for admin dashboard
CREATE OR REPLACE VIEW crypto_payments_summary AS
SELECT
  u.id as user_id,
  u.telegram_id,
  COUNT(*) as total_payments,
  COUNT(CASE WHEN cp.status = 'confirmed' THEN 1 END) as successful_payments,
  COUNT(CASE WHEN cp.status = 'failed' THEN 1 END) as failed_payments,
  SUM(CASE WHEN cp.status = 'confirmed' THEN cp.amount_usd ELSE 0 END) as total_amount_usd,
  MAX(cp.created_at) as last_payment_at,
  MAX(cp.network) as last_network_used
FROM users u
LEFT JOIN crypto_payments cp ON u.id = cp.user_id
GROUP BY u.id, u.telegram_id;

-- Insert default settings for TON network
INSERT INTO crypto_payment_settings (network, enabled, wallet_address, confirmation_depth)
VALUES ('ton', true, 'UQDSigrWq04Tuec5ltc4OAUeqOe-3f5NQoope0L3VujH4ckz', 1)
ON CONFLICT (network) DO NOTHING;

-- Enable RLS
ALTER TABLE crypto_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE crypto_payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE crypto_price_cache ENABLE ROW LEVEL SECURITY;

-- RLS Policies for crypto_payments
CREATE POLICY "Users can read own crypto payments" ON crypto_payments
  FOR SELECT USING (auth.uid()::uuid = user_id);

CREATE POLICY "Admins can read all crypto payments" ON crypto_payments
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM admin_roles ar
    WHERE ar.email = auth.email()::text
  ));

CREATE POLICY "Only service role can insert crypto payments" ON crypto_payments
  FOR INSERT WITH CHECK (false); -- Controlled via edge function

CREATE POLICY "Only service role can update crypto payments" ON crypto_payments
  FOR UPDATE USING (false); -- Controlled via edge function

-- RLS Policies for crypto_payment_settings
CREATE POLICY "Settings are visible to admins and service role" ON crypto_payment_settings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.email = auth.email()::text
    )
  );

CREATE POLICY "Only admins can update settings" ON crypto_payment_settings
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM admin_roles ar
      WHERE ar.email = auth.email()::text
      AND ar.role = 'owner'
    )
  );

-- RLS Policies for crypto_price_cache
CREATE POLICY "Price cache is readable by all authenticated users" ON crypto_price_cache
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Only service role can manage price cache" ON crypto_price_cache
  FOR INSERT WITH CHECK (false);

-- Create function to process crypto payments (called from edge function)
CREATE OR REPLACE FUNCTION process_crypto_payment(
  p_user_id UUID,
  p_network crypto_network,
  p_tx_hash TEXT,
  p_amount_usd DECIMAL,
  p_amount_crypto DECIMAL,
  p_crypto_price DECIMAL,
  p_from_address TEXT,
  p_to_address TEXT
) RETURNS JSONB AS $$
DECLARE
  v_payment_id UUID;
  v_new_balance DECIMAL;
  v_transaction_id UUID;
BEGIN
  -- Start transaction
  BEGIN
    -- Create crypto payment record
    INSERT INTO crypto_payments (
      user_id, network, transaction_hash, status,
      amount_usd, amount_crypto, crypto_symbol, crypto_price,
      from_address, to_address,
      verified_at
    ) VALUES (
      p_user_id, p_network, p_tx_hash, 'confirmed'::crypto_payment_status,
      p_amount_usd, p_amount_crypto, UPPER(p_network::text), p_crypto_price,
      p_from_address, p_to_address,
      NOW()
    ) RETURNING id INTO v_payment_id;

    -- Update user balance
    UPDATE users
    SET balance = balance + p_amount_usd,
        updated_at = NOW()
    WHERE id = p_user_id
    RETURNING balance INTO v_new_balance;

    -- Create transaction record for audit trail
    INSERT INTO transactions (
      user_id, amount_usd, type, status, reference,
      metadata
    ) VALUES (
      p_user_id, p_amount_usd, 'add_fund'::transaction_type, 'success'::transaction_status, p_tx_hash,
      jsonb_build_object(
        'gateway', 'crypto',
        'network', p_network::text,
        'payment_id', v_payment_id::text,
        'amount_crypto', p_amount_crypto::text,
        'crypto_price', p_crypto_price::text,
        'from_address', p_from_address,
        'to_address', p_to_address
      )
    ) RETURNING id INTO v_transaction_id;

    -- Log to audit trail
    INSERT INTO order_audit_logs (
      user_id, action, details, metadata
    ) VALUES (
      p_user_id, 'add_funds_crypto'::audit_action,
      jsonb_build_object(
        'network', p_network::text,
        'amount_usd', p_amount_usd::text,
        'payment_id', v_payment_id::text
      ),
      jsonb_build_object(
        'transaction_id', v_transaction_id::text,
        'tx_hash', p_tx_hash
      )
    );

    RETURN jsonb_build_object(
      'success', true,
      'payment_id', v_payment_id::text,
      'new_balance', v_new_balance::text,
      'amount_usd', p_amount_usd::text
    );

  EXCEPTION WHEN OTHERS THEN
    -- Log error
    INSERT INTO crypto_payments (
      user_id, network, transaction_hash, status,
      amount_usd, amount_crypto, crypto_symbol, crypto_price,
      from_address, to_address
    ) VALUES (
      p_user_id, p_network, p_tx_hash, 'failed'::crypto_payment_status,
      p_amount_usd, p_amount_crypto, UPPER(p_network::text), p_crypto_price,
      p_from_address, p_to_address
    );

    RETURN jsonb_build_object(
      'success', false,
      'error', SQLERRM
    );
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON crypto_payments TO authenticated;
GRANT SELECT ON crypto_payment_settings TO authenticated;
GRANT SELECT ON crypto_price_cache TO authenticated;
GRANT EXECUTE ON FUNCTION process_crypto_payment TO authenticated;

-- Create comment documentation
COMMENT ON TABLE crypto_payments IS 'Tracks all cryptocurrency payment transactions (TON, ETH, SOL, MATIC, BNB)';
COMMENT ON TABLE crypto_payment_settings IS 'Admin configuration for cryptocurrency payment networks';
COMMENT ON TABLE crypto_price_cache IS 'Cache for cryptocurrency prices to reduce API calls';
COMMENT ON FUNCTION process_crypto_payment IS 'Process verified crypto payment and credit user balance';

-- Notify about migration
SELECT notification('Crypto payment support added successfully. Configure settings in crypto_payment_settings table.');
