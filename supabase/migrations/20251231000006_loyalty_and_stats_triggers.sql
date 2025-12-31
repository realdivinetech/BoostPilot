-- Add total_spent_usd to users for consistent tier calculation
ALTER TABLE public.users 
ADD COLUMN IF NOT EXISTS total_spent_usd NUMERIC(15, 2) DEFAULT 0.00 CHECK (total_spent_usd >= 0);

-- Function to update user stats and loyalty tier
CREATE OR REPLACE FUNCTION update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_cost_usd NUMERIC;
    v_total_spent_usd NUMERIC;
    v_new_tier public.user_loyalty_tier;
BEGIN
    -- Only proceed if status changed to a "done" state
    IF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status AND NEW.status IN ('complete', 'partial')) THEN
        -- Calculate USD cost of this order
        -- We can get this from metadata if stored, or calculate from cost and exchange rate.
        -- In place_order, cost_usd is stored in transaction metadata, but not directly in order.
        -- Let's assume we want to track it. For now, we'll use a simplified conversion or look up the rate.
        
        -- Simplified: If order is complete, add full cost. If partial, add (cost - refund).
        -- But we need it in USD. 
        -- Let's try to get the rate from fx_rates if currency is not USD.
        
        v_cost_usd := NEW.cost; -- Default if USD
        IF NEW.currency <> 'USD' THEN
            SELECT (NEW.cost / rate) INTO v_cost_usd 
            FROM public.fx_rates 
            WHERE target_currency = NEW.currency 
            LIMIT 1;
        END IF;

        -- If partial, we should only count the delivered part
        IF NEW.status = 'partial' AND NEW.remaining > 0 AND NEW.quantity > 0 THEN
            v_cost_usd := v_cost_usd * (1 - (NEW.remaining::NUMERIC / NEW.quantity::NUMERIC));
        END IF;

        -- Update users table
        UPDATE public.users
        SET 
            spent_balance = spent_balance + (NEW.cost - COALESCE((SELECT amount FROM public.transactions WHERE metadata->>'order_id' = NEW.id::text AND type = 'refund' LIMIT 1), 0)),
            total_spent_usd = total_spent_usd + v_cost_usd
        WHERE id = NEW.user_id
        RETURNING total_spent_usd INTO v_total_spent_usd;

        -- Determine New Tier
        IF v_total_spent_usd >= 500 THEN
            v_new_tier := 'gold';
        ELSIF v_total_spent_usd >= 100 THEN
            v_new_tier := 'silver';
        ELSE
            v_new_tier := 'bronze';
        END IF;

        -- Update tier if changed
        UPDATE public.users SET loyalty_tier = v_new_tier WHERE id = NEW.user_id AND loyalty_tier <> v_new_tier;

        -- Referral Bonus Logic: Award bonus on first order
        IF (v_total_spent_usd > 0 AND (v_total_spent_usd - v_cost_usd) <= 0) THEN
            DECLARE
                v_referrer_id UUID;
                v_bonus_amount NUMERIC;
                v_bonus_type TEXT;
                v_ref_code TEXT;
            BEGIN
                SELECT referred_by INTO v_referrer_id FROM public.users WHERE id = NEW.user_id;
                
                IF v_referrer_id IS NOT NULL THEN
                    -- Get referrer's bonus settings
                    SELECT bonus_type, bonus_value, code INTO v_bonus_type, v_bonus_amount, v_ref_code
                    FROM public.referrals 
                    WHERE owner_user_id = v_referrer_id AND active = true 
                    LIMIT 1;

                    IF v_bonus_amount > 0 THEN
                        -- If percentage, it's % of the first order
                        IF v_bonus_type = 'percentage' THEN
                            v_bonus_amount := (v_bonus_amount / 100) * NEW.cost;
                        END IF;

                        -- Award Bonus
                        PERFORM public.increment_balance(v_referrer_id, v_bonus_amount);

                        -- Log Transaction
                        INSERT INTO public.transactions (user_id, type, amount, currency, status, reference, metadata)
                        VALUES (
                            v_referrer_id, 
                            'reward', 
                            v_bonus_amount, 
                            NEW.currency, 
                            'success', 
                            'REF-' || NEW.user_id,
                            jsonb_build_object('reason', 'Referral Bonus', 'referee_id', NEW.user_id, 'order_id', NEW.id)
                        );
                    END IF;
                END IF;
            END;
        END IF;

    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for order status changes
DROP TRIGGER IF EXISTS trigger_update_user_loyalty ON public.orders;
CREATE TRIGGER trigger_update_user_loyalty
    AFTER UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION update_user_loyalty_and_stats();

-- RPC: Get Dashboard Stats
CREATE OR REPLACE FUNCTION get_dashboard_stats()
RETURNS JSONB AS $$
DECLARE
    v_total_users INT;
    v_total_orders INT;
    v_total_revenue NUMERIC;
    v_active_tickets INT;
    v_stats JSONB;
BEGIN
    SELECT COUNT(*) INTO v_total_users FROM public.users;
    SELECT COUNT(*) INTO v_total_orders FROM public.orders;
    SELECT SUM(cost) INTO v_total_revenue FROM public.orders WHERE status IN ('complete', 'partial');
    SELECT COUNT(*) INTO v_active_tickets FROM public.tickets WHERE status IN ('open', 'pending');
    
    v_stats := jsonb_build_object(
        'total_users', v_total_users,
        'total_orders', v_total_orders,
        'total_revenue', COALESCE(v_total_revenue, 0),
        'active_tickets', v_active_tickets,
        'timestamp', NOW()
    );
    
    RETURN v_stats;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
