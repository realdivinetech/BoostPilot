-- Update gateways setting to include korapay
UPDATE public.settings 
SET value = value || '{"korapay": {"enabled": true, "name": "Korapay (NGN)", "description": "Pay with Naira (Card/Bank Transfer)", "allowed_currencies": ["NGN"], "markup_pct": 1.5}}'::jsonb
WHERE key = 'gateways';
