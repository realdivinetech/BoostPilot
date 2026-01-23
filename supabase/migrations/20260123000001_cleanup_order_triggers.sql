-- Cleanup redundant triggers on orders table and consolidate into one
DO $$
BEGIN
    -- Drop all known legacy trigger names to avoid double-firing
    DROP TRIGGER IF EXISTS tr_update_user_stats ON public.orders;
    DROP TRIGGER IF EXISTS on_order_completed_loyalty ON public.orders;
    DROP TRIGGER IF EXISTS on_order_created_stats ON public.orders;
    DROP TRIGGER IF EXISTS trigger_update_user_loyalty ON public.orders;
    DROP TRIGGER IF EXISTS tr_order_notification ON public.orders; -- This is for notifications, keep it separate if needed

    -- Create a single consolidated trigger
    CREATE TRIGGER tr_update_user_stats_consolidated
    AFTER INSERT OR UPDATE OF status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_loyalty_and_stats();

END $$;
