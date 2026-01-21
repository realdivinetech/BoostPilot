-- Update gateways setting to include expanded korapay currencies
UPDATE public.settings 
SET value = jsonb_set(
  value, 
  '{korapay}', 
  '{
    "enabled": true, 
    "name": "Korapay", 
    "description": "Secure payments via Card, Bank Transfer, and Mobile Money in multiple currencies.", 
    "allowed_currencies": ["NGN", "USD", "GBP", "GHS", "KES", "ZAR", "XAF", "XOF", "EGP"], 
    "markup_pct": 1.5
  }'::jsonb
)
WHERE key = 'gateways';
