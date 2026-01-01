-- Migration to enhance SMM panel features

-- 1. Update order_status enum to include 'refilling' and 'in_progress'
-- Note: PostgreSQL doesn't support easy ALTER TYPE for enums in all versions, 
-- but we can check and add if missing.
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'order_status' AND e.enumlabel = 'refilling') THEN
        ALTER TYPE public.order_status ADD VALUE 'refilling';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname = 'order_status' AND e.enumlabel = 'in_progress') THEN
        ALTER TYPE public.order_status ADD VALUE 'in_progress';
    END IF;
END $$;

-- 2. Enhance Services table
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS has_refill BOOLEAN DEFAULT FALSE;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS has_cancel BOOLEAN DEFAULT FALSE;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS has_drip BOOLEAN DEFAULT FALSE;

-- 3. Enhance Orders table
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS refill_status TEXT; -- 'none', 'pending', 'processing', 'completed', 'failed'
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS refill_history JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_manual_override BOOLEAN DEFAULT FALSE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS last_sync_at TIMESTAMPTZ;

-- 4. Create Audit Logs for Order Changes (Manual Overrides)
CREATE TABLE IF NOT EXISTS public.order_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    admin_id UUID REFERENCES auth.users(id), -- If using Supabase Auth for admins
    old_status public.order_status,
    new_status public.order_status,
    reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Enable RLS on audit logs
ALTER TABLE public.order_audit_logs ENABLE ROW LEVEL SECURITY;
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Admins can view audit logs' AND tablename = 'order_audit_logs') THEN
        CREATE POLICY "Admins can view audit logs" ON public.order_audit_logs
            FOR SELECT TO authenticated
            USING (EXISTS (SELECT 1 FROM public.admin_roles WHERE email = auth.jwt() ->> 'email'));
    END IF;
END $$;
