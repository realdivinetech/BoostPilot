-- Cleanup redundant triggers on orders table and consolidate into one
-- This prevents double-firing of referral rewards and stats updates

DO $$
BEGIN
    -- Drop all known legacy trigger names to avoid double-firing
    DROP TRIGGER IF EXISTS tr_update_user_stats ON public.orders;
    DROP TRIGGER IF EXISTS on_order_completed_loyalty ON public.orders;
    DROP TRIGGER IF EXISTS on_order_created_stats ON public.orders;
    DROP TRIGGER IF EXISTS trigger_update_user_loyalty ON public.orders;
    
    -- Note: tr_order_notification is usually separate for Telegram alerts, 
    -- but we ensure the core logic is in the consolidated one.

    -- Ensure the consolidated trigger exists
    DROP TRIGGER IF EXISTS tr_update_user_stats_consolidated ON public.orders;
    CREATE TRIGGER tr_update_user_stats_consolidated
    AFTER INSERT OR UPDATE OF status OR DELETE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.update_user_loyalty_and_stats();

END $$;
