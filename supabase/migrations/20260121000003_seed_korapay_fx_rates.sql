-- Seed additional FX rates for Korapay multi-currency support
INSERT INTO public.fx_rates (target_currency, rate, spread_pct, source)
VALUES 
  ('GBP', 0.79, 1.0, 'initial_seed'),
  ('GHS', 14.50, 2.0, 'initial_seed'),
  ('KES', 130.00, 2.0, 'initial_seed'),
  ('ZAR', 19.00, 2.0, 'initial_seed'),
  ('XAF', 600.00, 2.0, 'initial_seed'),
  ('XOF', 600.00, 2.0, 'initial_seed'),
  ('EGP', 48.00, 2.0, 'initial_seed')
ON CONFLICT (target_currency) DO NOTHING;

-- Update Korapay settings to include all supported currencies
UPDATE public.settings 
SET value = jsonb_set(
  value, 
  '{korapay,allowed_currencies}', 
  '["NGN", "USD", "GBP", "GHS", "KES", "ZAR", "XAF", "XOF", "EGP"]'::jsonb
)
WHERE key = 'gateways';
