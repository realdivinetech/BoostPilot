-- Increase precision for cost and charge in orders table
ALTER TABLE public.orders 
ALTER COLUMN cost TYPE NUMERIC(15, 6),
ALTER COLUMN charge TYPE NUMERIC(15, 6);
