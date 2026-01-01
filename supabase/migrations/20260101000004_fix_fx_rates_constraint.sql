
-- Fix FX rates constraint to allow upsert by target_currency
-- First, remove any duplicates if they exist
DELETE FROM public.fx_rates a USING (
    SELECT MIN(id) as id, target_currency 
    FROM public.fx_rates 
    GROUP BY target_currency 
    HAVING COUNT(*) > 1
) b
WHERE a.target_currency = b.target_currency 
AND a.id <> b.id;

-- Then add the unique constraint
ALTER TABLE public.fx_rates ADD CONSTRAINT fx_rates_target_currency_unique UNIQUE (target_currency);
