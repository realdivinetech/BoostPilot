-- Migration: Fix RLS recursion with security definer functions and improve idempotency
-- Date: 2026-01-12
-- Fixes: Issue 1 (RLS recursion), Issue 11 (idempotency TTL)

-- ============================================================================
-- PART 1: Create Security Definer Functions to Break RLS Recursion
-- ============================================================================

-- Function to check if user is admin (SECURITY DEFINER to bypass RLS)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE email = COALESCE(auth.jwt() ->> 'email', '')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Function to check if user is owner
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE email = COALESCE(auth.jwt() ->> 'email', '')
    AND role = 'owner'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Function to check if user is manager
CREATE OR REPLACE FUNCTION public.is_manager()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE email = COALESCE(auth.jwt() ->> 'email', '')
    AND role IN ('owner', 'manager', 'admin')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Function to check if user is support
CREATE OR REPLACE FUNCTION public.is_support()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_roles
    WHERE email = COALESCE(auth.jwt() ->> 'email', '')
    AND role IN ('owner', 'admin', 'support')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================================
-- PART 2: Update RLS Policies to Use Security Definer Functions
-- ============================================================================

-- Users table
DROP POLICY IF EXISTS "Admins can manage users" ON public.users;
CREATE POLICY "Admins can manage users" ON public.users
    FOR ALL USING (public.is_admin());

-- Orders table
DROP POLICY IF EXISTS "Admins can manage orders" ON public.orders;
CREATE POLICY "Admins can manage orders" ON public.orders
    FOR ALL USING (public.is_admin());

-- Tickets table
DROP POLICY IF EXISTS "Admins can manage tickets" ON public.tickets;
CREATE POLICY "Admins can manage tickets" ON public.tickets
    FOR ALL USING (public.is_admin());

-- Ticket messages table
DROP POLICY IF EXISTS "Admins can manage ticket_messages" ON public.ticket_messages;
CREATE POLICY "Admins can manage ticket_messages" ON public.ticket_messages
    FOR ALL USING (public.is_admin());

-- Transactions table
DROP POLICY IF EXISTS "Admins can manage transactions" ON public.transactions;
CREATE POLICY "Admins can manage transactions" ON public.transactions
    FOR ALL USING (public.is_admin());

-- Notifications table
DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;
CREATE POLICY "Admins can manage notifications" ON public.notifications
    FOR ALL USING (public.is_admin());

-- FX rates table
DROP POLICY IF EXISTS "Admins can manage fx_rates" ON public.fx_rates;
CREATE POLICY "Admins can manage fx_rates" ON public.fx_rates
    FOR ALL USING (public.is_admin());

-- Settings table
DROP POLICY IF EXISTS "Admins can manage settings" ON public.settings;
CREATE POLICY "Admins can manage settings" ON public.settings
    FOR ALL USING (public.is_admin());

-- Announcements table
DROP POLICY IF EXISTS "Admins can manage announcements" ON public.announcements;
CREATE POLICY "Admins can manage announcements" ON public.announcements
    FOR ALL USING (public.is_admin());

-- ============================================================================
-- PART 3: Ensure admin_roles table has minimal RLS
-- ============================================================================

-- Disable RLS on admin_roles or keep it minimal (no self-referential checks)
ALTER TABLE public.admin_roles DISABLE ROW LEVEL SECURITY;

-- Optional: Enable RLS with minimal policy - allow only admins to view all, others see nothing
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view and manage admin_roles" ON public.admin_roles;
CREATE POLICY "Admins can view and manage admin_roles" ON public.admin_roles
    FOR ALL USING (public.is_admin());

-- ============================================================================
-- PART 4: Add Idempotency Key Improvements
-- ============================================================================

-- If idempotency_keys table doesn't have expires_at column, add it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'idempotency_keys' AND column_name = 'expires_at'
  ) THEN
    ALTER TABLE public.idempotency_keys ADD COLUMN expires_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Create index for cleaning up expired keys
DROP INDEX IF EXISTS idx_idempotency_keys_expires_at;
CREATE INDEX idx_idempotency_keys_expires_at ON public.idempotency_keys (expires_at);

-- Create function to cleanup expired idempotency keys
CREATE OR REPLACE FUNCTION public.cleanup_expired_idempotency_keys()
RETURNS void AS $$
BEGIN
  DELETE FROM public.idempotency_keys
  WHERE expires_at IS NOT NULL AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Enable RLS on idempotency_keys if not already
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Idempotency keys read/write access" ON public.idempotency_keys;
-- Allow service role to manage idempotency keys (no RLS restriction for service role)
-- Regular users shouldn't directly access this table

-- ============================================================================
-- PART 5: Update place_order function to include expires_at
-- ============================================================================

-- Note: The place_order Edge Function will now include:
-- expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000) (24 hour TTL)

COMMENT ON FUNCTION public.is_admin() IS 'Check if authenticated user is an admin. Uses SECURITY DEFINER to bypass RLS and prevent recursion.';
COMMENT ON FUNCTION public.is_owner() IS 'Check if authenticated user is an owner. Uses SECURITY DEFINER to bypass RLS and prevent recursion.';
COMMENT ON FUNCTION public.is_manager() IS 'Check if authenticated user is a manager. Uses SECURITY DEFINER to bypass RLS and prevent recursion.';
COMMENT ON FUNCTION public.is_support() IS 'Check if authenticated user is support staff. Uses SECURITY DEFINER to bypass RLS and prevent recursion.';

