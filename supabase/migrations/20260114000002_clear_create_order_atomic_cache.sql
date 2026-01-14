-- Migration: Drop create_order_atomic to clear cache
-- Date: 2026-01-14

-- Drop all existing signatures (be specific to avoid conflicts)
DROP FUNCTION IF EXISTS public.create_order_atomic(UUID, INTEGER, INTEGER, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, JSONB, TEXT, NUMERIC, JSONB, TIMESTAMPTZ) CASCADE;
