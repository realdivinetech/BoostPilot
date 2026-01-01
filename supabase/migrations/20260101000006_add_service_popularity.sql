-- Migration to add popularity column to services table
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS popularity INTEGER DEFAULT 0;
