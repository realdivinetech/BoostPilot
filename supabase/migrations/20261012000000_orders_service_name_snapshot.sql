-- Snapshot the service name onto each order so order history stays readable
-- even when the referenced service is deleted or renamed.
--
-- orders.service_id is ON DELETE SET NULL (see 20251231000004), so deleting a
-- service used to null out the join and the miniapp/admin fell back to
-- "Unknown Service".

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS service_name TEXT;

COMMENT ON COLUMN public.orders.service_name IS
  'Service name as it was when the order was placed. Kept so history remains readable after the service is deleted or renamed.';

-- Backfill from the order-status notifications, whose payload already stores a
-- copy of the service name captured at each status change.
WITH latest AS (
  SELECT DISTINCT ON ((payload->>'order_id'))
    (payload->>'order_id')::uuid AS order_id,
    payload->>'service_name'     AS service_name
  FROM public.notifications
  WHERE type = 'order_status'
    AND payload->>'order_id' IS NOT NULL
    AND payload->>'service_name' IS NOT NULL
    AND payload->>'service_name' <> 'Service'
  ORDER BY (payload->>'order_id'), created_at DESC
)
UPDATE public.orders o
SET service_name = l.service_name
FROM latest l
WHERE o.id = l.order_id
  AND o.service_name IS NULL;

-- Backfill anything still missing from the live service row.
UPDATE public.orders o
SET service_name = s.name
FROM public.services s
WHERE o.service_id = s.id
  AND o.service_name IS NULL;

CREATE OR REPLACE FUNCTION public.orders_snapshot_service_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.service_name IS NULL AND NEW.service_id IS NOT NULL THEN
    SELECT s.name INTO NEW.service_name FROM public.services s WHERE s.id = NEW.service_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_snapshot_service_name ON public.orders;

CREATE TRIGGER trg_orders_snapshot_service_name
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.orders_snapshot_service_name();
