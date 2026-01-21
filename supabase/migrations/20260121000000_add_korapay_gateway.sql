-- Seed Korapay gateway if it doesn't exist
INSERT INTO payment_gateways (name, display_name, description, enabled, fee_percentage, display_order, icon_url, gateway_config)
VALUES (
    'korapay', 
    'Korapay (Multi-Currency)', 
    'Secure payments via Card, Bank Transfer, and Mobile Money in multiple currencies.', 
    true, 
    1.5, 
    2, 
    'https://korapay.com/favicon.ico',
    '{"allowed_currencies": ["NGN", "USD", "GBP", "GHS", "KES", "ZAR", "XAF", "XOF", "EGP"]}'::jsonb
)
ON CONFLICT (name) DO UPDATE 
SET 
    display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    gateway_config = EXCLUDED.gateway_config;
