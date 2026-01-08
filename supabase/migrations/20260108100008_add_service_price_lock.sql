-- Add price lock field to services
ALTER TABLE services ADD COLUMN IF NOT EXISTS is_price_locked BOOLEAN DEFAULT false;

-- Add comment for clarity
COMMENT ON COLUMN services.is_price_locked IS 'If true, automated syncs will not overwrite the rate_per_1000_base';
