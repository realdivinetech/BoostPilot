-- Add webhook_url column to payment_gateways table
ALTER TABLE payment_gateways 
ADD COLUMN IF NOT EXISTS webhook_url VARCHAR(500);

-- Update existing gateways with their webhook URLs
UPDATE payment_gateways 
SET webhook_url = CASE 
  WHEN name = 'heleket' THEN 'https://slhabalxiecobkzbkiqd.supabase.co/functions/v1/webhook_heleket'
  WHEN name = 'korapay' THEN 'https://slhabalxiecobkzbkiqd.supabase.co/functions/v1/webhook_korapay'
  ELSE webhook_url
END
WHERE name IN ('heleket', 'korapay');