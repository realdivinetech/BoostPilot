-- Migration to add dynamic form support to services and orders

-- 1. Update Services table
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'Default';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS extra_parameters JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS field_labels JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS field_descriptions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS required_fields TEXT[] DEFAULT '{}'::text[];

-- 2. Update Orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS start_count INT DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS charge NUMERIC(15, 2) DEFAULT 0.00;
