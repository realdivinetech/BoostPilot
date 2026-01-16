-- Migration: Fix completed_order_count to count fulfilled orders (completed + partial)
-- Date: 2026-01-16
-- Purpose: Track orders that have been fulfilled (either fully completed or partially fulfilled)
-- Includes:
--   - 'completed' orders: fully fulfilled
--   - 'partial' orders: partially fulfilled (some qty delivered, remainder refunded)

-- 1. Recalculate all completed order counts using 'completed' and 'partial' status
UPDATE public.users
SET completed_order_count = (
  SELECT COUNT(*)
  FROM public.orders
  WHERE orders.user_id = users.id
    AND orders.status IN ('completed', 'partial')
);

-- 2. Update the trigger function to count both 'completed' and 'partial' status
CREATE OR REPLACE FUNCTION public.update_user_completed_order_count()
RETURNS TRIGGER AS $$
BEGIN
  -- If order is being inserted as completed or partial, increment count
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

    -- Check if status changed TO completed or partial (from unfulfilled state)
    IF NEW.status IN ('completed', 'partial') AND OLD.status NOT IN ('completed', 'partial') THEN
      UPDATE public.users 
      SET completed_order_count = completed_order_count + 1,
          updated_at = NOW()
      WHERE id = NEW.user_id;
    
    -- Check if status changed FROM completed/partial to something else (unfulfilled)
    ELSIF OLD.status IN ('completed', 'partial') AND NEW.status NOT IN ('completed', 'partial') THEN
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

-- 3. Update the function comment
COMMENT ON FUNCTION public.update_user_completed_order_count IS 'Trigger function that updates users.completed_order_count when orders are inserted, updated, or deleted. Counts fulfilled orders with status IN (''completed'', ''partial''). Partial orders represent partial fulfillment where some quantity was delivered and remainder refunded.';
