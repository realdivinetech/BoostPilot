-- Migration: Add NDPR compliance columns to users table
-- Date: 2026-01-14

ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS terms_accepted BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS ndpr_consent BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS consent_date TIMESTAMPTZ;

-- Update RLS if necessary (usually users can update their own consent)
-- Policies for public.users already exist in full_schema.sql
