-- Fix provider deletion blocking due to logs
ALTER TABLE private.provider_logs DROP CONSTRAINT IF EXISTS provider_logs_provider_id_fkey;
ALTER TABLE private.provider_logs 
    ADD CONSTRAINT provider_logs_provider_id_fkey 
    FOREIGN KEY (provider_id) 
    REFERENCES public.providers(id) 
    ON DELETE CASCADE;

ALTER TABLE private.provider_logs DROP CONSTRAINT IF EXISTS provider_logs_order_id_fkey;
ALTER TABLE private.provider_logs 
    ADD CONSTRAINT provider_logs_order_id_fkey 
    FOREIGN KEY (order_id) 
    REFERENCES public.orders(id) 
    ON DELETE CASCADE;

-- Allow orders to persist even if service is deleted (optional but prevents blocking)
ALTER TABLE public.orders ALTER COLUMN service_id DROP NOT NULL;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_service_id_fkey;
ALTER TABLE public.orders 
    ADD CONSTRAINT orders_service_id_fkey 
    FOREIGN KEY (service_id) 
    REFERENCES public.services(id) 
    ON DELETE SET NULL;
