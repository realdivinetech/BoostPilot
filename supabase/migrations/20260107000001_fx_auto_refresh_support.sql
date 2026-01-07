-- Add is_manual flag to fx_rates to exclude manually set prices from auto-refresh
ALTER TABLE public.fx_rates ADD COLUMN IF NOT EXISTS is_manual BOOLEAN DEFAULT FALSE;

-- Add or update setting to track the last auto-refresh time
INSERT INTO public.settings (key, value, description)
VALUES ('last_fx_auto_refresh', '"2026-01-01T00:00:00Z"'::jsonb, 'Timestamp of the last successful FX auto-refresh')
ON CONFLICT (key) DO NOTHING;
