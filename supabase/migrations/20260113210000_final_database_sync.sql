-- Migration: Final Database Sync and Fixes
-- Date: 2026-01-13
-- Description: Consolidates all recent database fixes to ensure they are applied correctly.

-- 1. Enable pg_net extension
CREATE EXTENSION IF NOT EXISTS "pg_net";

-- 2. Redefine update_user_loyalty_and_stats with expanded status inclusion
CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_total_spent_usd NUMERIC(15, 6);
    v_order_count INTEGER;
    v_new_tier public.user_loyalty_tier;
    v_referred_by UUID;
    v_bonus_type TEXT;
    v_bonus_value NUMERIC;
    v_referral_config JSONB;
    v_bonus_amount_usd NUMERIC;
    v_min_order NUMERIC := 0;
    v_reward_ref TEXT;
BEGIN
    -- Calculate total spent in USD using the pre-calculated charge_usd from orders
    -- We include all orders that are not cancelled, failed, or refunded to avoid 0.00 display issues.
    SELECT COALESCE(SUM(charge_usd), 0), COUNT(*)
    INTO v_total_spent_usd, v_order_count
    FROM public.orders
    WHERE user_id = NEW.user_id 
      AND status NOT IN ('cancelled', 'failed', 'refunded');

    -- Determine new tier based on USD spent
    v_new_tier := CASE 
        WHEN v_total_spent_usd >= 1000 THEN 'gold'::public.user_loyalty_tier
        WHEN v_total_spent_usd >= 250 THEN 'silver'::public.user_loyalty_tier
        ELSE 'bronze'::public.user_loyalty_tier
    END;

    -- Update user stats and tier
    UPDATE public.users
    SET 
        total_spent_usd = v_total_spent_usd,
        spent_balance = v_total_spent_usd,
        order_count = v_order_count,
        loyalty_tier = v_new_tier,
        updated_at = NOW()
    WHERE id = NEW.user_id;

    -- Referral Bonus Logic (Awarded when order becomes completed or partial)
    IF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status AND NEW.status IN ('completed', 'partial')) THEN
        -- Get who referred this user
        SELECT referred_by INTO v_referred_by FROM public.users WHERE id = NEW.user_id;

        IF v_referred_by IS NOT NULL THEN
            -- Check if bonus already awarded for this order to prevent duplicates
            v_reward_ref := 'REF-' || NEW.user_id || '-' || NEW.id;
            IF NOT EXISTS (SELECT 1 FROM public.transactions WHERE reference = v_reward_ref AND type = 'reward') THEN
                -- Try to get user-specific referral config
                SELECT bonus_type, bonus_value INTO v_bonus_type, v_bonus_value
                FROM public.referrals 
                WHERE owner_user_id = v_referred_by AND active = true 
                LIMIT 1;

                -- Fallback to global config if not found
                IF v_bonus_type IS NULL THEN
                    SELECT value INTO v_referral_config FROM public.settings WHERE key = 'referral_config';
                    IF v_referral_config IS NOT NULL THEN
                        v_bonus_type := v_referral_config->>'bonus_type';
                        v_bonus_value := (v_referral_config->>'bonus_value')::NUMERIC;
                        IF v_referral_config ? 'min_order_for_bonus' THEN
                            v_min_order := (v_referral_config->>'min_order_for_bonus')::NUMERIC;
                        END IF;
                    END IF;
                END IF;

                IF v_bonus_value > 0 AND NEW.charge_usd >= v_min_order THEN
                    IF v_bonus_type = 'percentage' THEN
                        v_bonus_amount_usd := (v_bonus_value / 100) * NEW.charge_usd;
                    ELSE
                        -- For fixed bonus, award on first qualifying order
                        IF (v_total_spent_usd - NEW.charge_usd) <= 0 THEN
                            v_bonus_amount_usd := v_bonus_value;
                        ELSE
                            v_bonus_amount_usd := 0;
                        END IF;
                    END IF;

                    IF v_bonus_amount_usd > 0 THEN
                        -- Award Bonus
                        UPDATE public.users SET balance = balance + v_bonus_amount_usd WHERE id = v_referred_by;

                        -- Log Transaction
                        INSERT INTO public.transactions (user_id, type, amount, currency, status, reference, metadata)
                        VALUES (
                            v_referred_by, 
                            'reward', 
                            v_bonus_amount_usd, 
                            'USD', 
                            'success', 
                            v_reward_ref,
                            jsonb_build_object('reason', 'Referral Commission', 'referee_id', NEW.user_id, 'order_id', NEW.id, 'order_charge_usd', NEW.charge_usd)
                        );
                    END IF;
                END IF;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Redefine trigger_sync_orders_notification
CREATE OR REPLACE FUNCTION public.trigger_sync_orders_notification()
RETURNS TRIGGER AS $$
BEGIN
    -- Call the sync_orders edge function immediately
    PERFORM
      net.http_post(
        url := (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_URL') || '/functions/v1/sync_orders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (SELECT value FROM vault.secrets WHERE name = 'SUPABASE_SERVICE_ROLE_KEY')
        ),
        body := jsonb_build_object('notification_id', NEW.id)
      );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Re-ensure triggers exist
DROP TRIGGER IF EXISTS trigger_notification_immediate_sync ON public.notifications;
CREATE TRIGGER trigger_notification_immediate_sync
    AFTER INSERT ON public.notifications
    FOR EACH ROW
    WHEN (NEW.status = 'queued')
    EXECUTE FUNCTION public.trigger_sync_orders_notification();

-- 5. Backfill charge_usd for any missing orders (using current fx_rates)
UPDATE public.orders o
SET charge_usd = CASE 
    WHEN o.currency = 'USD' OR o.currency IS NULL THEN o.charge
    ELSE o.charge / COALESCE((SELECT rate FROM public.fx_rates WHERE target_currency = o.currency), 1)
END
WHERE (o.charge_usd IS NULL OR o.charge_usd = 0) AND o.charge > 0;

-- 6. Recalculate stats for all users
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT id FROM public.users LOOP
        UPDATE public.users u
        SET 
            total_spent_usd = (SELECT COALESCE(SUM(charge_usd), 0) FROM public.orders WHERE user_id = u.id AND status NOT IN ('cancelled', 'failed', 'refunded')),
            spent_balance = (SELECT COALESCE(SUM(charge_usd), 0) FROM public.orders WHERE user_id = u.id AND status NOT IN ('cancelled', 'failed', 'refunded')),
            order_count = (SELECT COUNT(*) FROM public.orders WHERE user_id = u.id AND status NOT IN ('cancelled', 'failed', 'refunded'))
        WHERE u.id = r.id;

        -- Update loyalty tier
        UPDATE public.users u
        SET loyalty_tier = CASE 
            WHEN total_spent_usd >= 1000 THEN 'gold'::public.user_loyalty_tier
            WHEN total_spent_usd >= 250 THEN 'silver'::public.user_loyalty_tier
            ELSE 'bronze'::public.user_loyalty_tier
        END
        WHERE u.id = r.id;
    END LOOP;
END;
$$;
