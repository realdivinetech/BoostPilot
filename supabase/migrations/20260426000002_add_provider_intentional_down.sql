-- Add is_intentionally_down column to providers table
ALTER TABLE providers ADD COLUMN IF NOT EXISTS is_intentionally_down BOOLEAN DEFAULT FALSE;

-- Update existing down providers if needed (optional, but good for consistency)
-- UPDATE providers SET is_intentionally_down = FALSE WHERE is_intentionally_down IS NULL;
