-- Migration: Add completed_order_count to users table (Corrected Version)
-- Date: 2026-01-15
-- Purpose: Maintain accurate completed order count in users table for quick access

-- 1. Add completed_order_count column to users
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS completed_order_count INTEGER DEFAULT 0;

-- 2. Populate initial counts from orders table
-- Using only valid enum values: completed, partial
UPDATE public.users
SET completed_order_count = (
  SELECT COUNT(*)
  FROM public.orders
  WHERE orders.user_id = users.id
    AND orders.status IN ('completed', 'partial')
);

-- 3. Create trigger to update completed_order_count when orders change status
CREATE OR REPLACE FUNCTION public.update_user_completed_order_count()
RETURNS TRIGGER AS $$
BEGIN
  -- If order is being inserted as completed, increment count
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IN ('completed', 'partial') THEN
      UPDATE public.users 
      SET completed_order_count = completed_order_count + 1,
          updated_at = NOW()
      WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
  
  -- If order status is being updated
  ELSIF TG_OP = 'UPDATE' THEN
    -- If the order changed owners, adjust both users accordingly
    IF OLD.user_id IS DISTINCT FROM NEW.user_id THEN
      IF OLD.status IN ('completed', 'partial') THEN
        UPDATE public.users
        SET completed_order_count = GREATEST(0, completed_order_count - 1),
            updated_at = NOW()
        WHERE id = OLD.user_id;
      END IF;
      IF NEW.status IN ('completed', 'partial') THEN
        UPDATE public.users
        SET completed_order_count = completed_order_count + 1,
            updated_at = NOW()
        WHERE id = NEW.user_id;
      END IF;
      RETURN NEW;
    END IF;

    -- Check if status changed to completed
    IF NEW.status IN ('completed', 'partial') 
       AND OLD.status NOT IN ('completed', 'partial') THEN
      UPDATE public.users 
      SET completed_order_count = completed_order_count + 1,
          updated_at = NOW()
      WHERE id = NEW.user_id;
    
    -- Check if status changed FROM completed to something else
    ELSIF OLD.status IN ('completed', 'partial')
          AND NEW.status NOT IN ('completed', 'partial') THEN
      UPDATE public.users 
      SET completed_order_count = GREATEST(0, completed_order_count - 1),
          updated_at = NOW()
      WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
  
  -- If order is being deleted
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('completed', 'partial') THEN
      UPDATE public.users 
      SET completed_order_count = GREATEST(0, completed_order_count - 1),
          updated_at = NOW()
      WHERE id = OLD.user_id;
    END IF;
    RETURN OLD;
  END IF;
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 4. Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_user_completed_order_count_trigger ON public.orders;

-- 5. Create the trigger
CREATE TRIGGER update_user_completed_order_count_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.update_user_completed_order_count();

-- 6. Create a function to verify and repair counts (for audit purposes)
CREATE OR REPLACE FUNCTION public.repair_completed_order_counts()
RETURNS TABLE(user_id UUID, expected_count INTEGER, actual_count INTEGER, fixed BOOLEAN) AS $$
DECLARE
  v_user_record RECORD;
  v_expected_count INTEGER;
  v_actual_count INTEGER;
BEGIN
  FOR v_user_record IN SELECT DISTINCT id FROM public.users
  LOOP
    -- Count actual completed orders
    SELECT COUNT(*) INTO v_expected_count
    FROM public.orders
    WHERE user_id = v_user_record.id
      AND status IN ('completed', 'partial');
    
    -- Get stored count
    SELECT completed_order_count INTO v_actual_count
    FROM public.users
    WHERE id = v_user_record.id;
    
    -- If mismatch, fix it
    IF v_expected_count != v_actual_count THEN
      UPDATE public.users 
      SET completed_order_count = v_expected_count,
          updated_at = NOW()
      WHERE id = v_user_record.id;
      
      RETURN QUERY SELECT v_user_record.id, v_expected_count, v_actual_count, true;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

COMMENT ON COLUMN public.users.completed_order_count IS 'Cached count of completed orders for this user. Maintained by triggers on orders table. Use this for quick queries instead of counting orders.';
COMMENT ON FUNCTION public.update_user_completed_order_count IS 'Trigger function that updates users.completed_order_count when orders are inserted, updated, or deleted.';
COMMENT ON FUNCTION public.repair_completed_order_counts IS 'Audit function to verify and repair completed_order_count if it drifts from actual count. Can be called periodically.';
