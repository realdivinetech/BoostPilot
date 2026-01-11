-- Migration: Fix public access for real-time and add service health trigger
-- Date: 2026-01-11

-- 1. Add public SELECT policies for real-time synchronization in MiniApp
-- We allow anonymous/public access to these tables as they are the source of truth for the service catalog.

-- Services
DROP POLICY IF EXISTS "Allow public read for services" ON public.services;
CREATE POLICY "Allow public read for services" ON public.services
    FOR SELECT USING (true);

-- Platforms
DROP POLICY IF EXISTS "Allow public read for platforms" ON public.platforms;
CREATE POLICY "Allow public read for platforms" ON public.platforms
    FOR SELECT USING (true);

-- Categories
DROP POLICY IF EXISTS "Allow public read for categories" ON public.categories;
CREATE POLICY "Allow public read for categories" ON public.categories
    FOR SELECT USING (true);

-- Announcements
DROP POLICY IF EXISTS "Allow public read for announcements" ON public.announcements;
CREATE POLICY "Allow public read for announcements" ON public.announcements
    FOR SELECT USING (true);

-- FX Rates
DROP POLICY IF EXISTS "Allow public read for fx_rates" ON public.fx_rates;
CREATE POLICY "Allow public read for fx_rates" ON public.fx_rates
    FOR SELECT USING (true);

-- Promos
DROP POLICY IF EXISTS "Allow public read for promos" ON public.promos;
CREATE POLICY "Allow public read for promos" ON public.promos
    FOR SELECT USING (true);

-- 2. Add trigger for automatic service health recalculation
-- This ensures health_status and health_metrics stay updated as orders are processed.

CREATE OR REPLACE FUNCTION public.on_order_status_change_recalculate_health()
RETURNS TRIGGER AS $$
BEGIN
    -- Only recalculate if status changed to a terminal state or if it's a new order in a terminal state
    IF (TG_OP = 'INSERT' AND NEW.status IN ('completed', 'partial', 'cancelled', 'failed')) OR
       (TG_OP = 'UPDATE' AND OLD.status <> NEW.status AND NEW.status IN ('completed', 'partial', 'cancelled', 'failed')) THEN
        PERFORM public.recalculate_service_health(NEW.service_id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_order_status_change_health ON public.orders;
CREATE TRIGGER tr_order_status_change_health
    AFTER INSERT OR UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.on_order_status_change_recalculate_health();
