-- Migration to increase precision for order costs and charges
-- This prevents small SMM orders from being rounded to 0.00

ALTER TABLE public.orders ALTER COLUMN cost TYPE NUMERIC(15, 6);
ALTER TABLE public.orders ALTER COLUMN charge TYPE NUMERIC(15, 6);
ALTER TABLE public.orders ALTER COLUMN discount_amount TYPE NUMERIC(15, 6);
