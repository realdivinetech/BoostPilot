-- Add gateways setting
INSERT INTO public.settings (key, value, description) 
VALUES ('gateways', '{"heleket": {"enabled": true, "name": "Heleket"}}'::jsonb, 'Payment gateway configurations and toggles')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
