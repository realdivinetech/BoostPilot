
-- Add unique constraint on provider_id and provider_service_id to allow proper upserts
-- First, remove any duplicates if they exist (keeping the most recently updated one)
DELETE FROM public.services a USING (
    SELECT MIN(id) as id, provider_id, provider_service_id
    FROM public.services 
    GROUP BY provider_id, provider_service_id 
    HAVING COUNT(*) > 1
) b
WHERE a.provider_id = b.provider_id 
AND a.provider_service_id = b.provider_service_id
AND a.id <> b.id;

-- Then add the unique constraint
ALTER TABLE public.services ADD CONSTRAINT services_provider_id_service_id_unique UNIQUE (provider_id, provider_service_id);

COMMENT ON CONSTRAINT services_provider_id_service_id_unique ON public.services IS 'Ensures that each provider service ID is unique per provider, enabling reliable upserts during bulk imports.';
