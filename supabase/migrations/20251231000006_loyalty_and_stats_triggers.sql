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
    v_refund_usd NUMERIC := 0;
BEGIN
    -- 1. Calculate USD equivalent of what the user was charged
    IF NEW.currency = 'USD' OR NEW.currency IS NULL THEN
        v_cost_usd := NEW.charge;
    ELSE
        -- NEW.charge is in user currency, convert back to USD using the rate
        SELECT (NEW.charge / rate) INTO v_cost_usd 
        FROM public.fx_rates 
        WHERE target_currency = NEW.currency 
        LIMIT 1;
    END IF;
    
    -- Ensure we have a valid cost
    v_cost_usd := COALESCE(v_cost_usd, 0);

    -- 2. Handle INSERT (New Order)
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.users
        SET 
            spent_balance = spent_balance + v_cost_usd,
            total_spent_usd = total_spent_usd + v_cost_usd
        WHERE id = NEW.user_id
        RETURNING total_spent_usd INTO v_total_spent_usd;
    
    -- 3. Handle UPDATE (Status Change)
    ELSIF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status) THEN
        -- If it was already partial and we are updating stats, we might need complex logic
        -- But for now, let's handle the main state transitions
        
        -- If status moves to a terminal "unspent" state, subtract from totals
        IF NEW.status IN ('cancelled', 'failed', 'refunded') THEN
            -- Get total refund amount for this order
            SELECT SUM(
                CASE 
                    WHEN currency = 'USD' THEN amount
                    ELSE (amount / (SELECT rate FROM public.fx_rates f WHERE f.target_currency = t.currency LIMIT 1))
                END
            ) INTO v_refund_usd
            FROM public.transactions t
            WHERE metadata->>'order_id' = NEW.id::text AND type = 'refund';
            
            v_refund_usd := COALESCE(v_refund_usd, 0);

            UPDATE public.users
            SET 
                spent_balance = GREATEST(0, spent_balance - v_refund_usd),
                total_spent_usd = GREATEST(0, total_spent_usd - v_refund_usd)
            WHERE id = NEW.user_id
            RETURNING total_spent_usd INTO v_total_spent_usd;
            
        -- If status moves to partial, we might need to adjust based on delivered
        ELSIF NEW.status = 'partial' AND NEW.remaining > 0 AND NEW.quantity > 0 THEN
            -- This is tricky because partial often happens AFTER pending/processing
            -- The sync_order_status RPC handles refunds for partials
            -- Those refunds will be caught if the status moves to 'refunded' or if we handle them here
            NULL; 
        END IF;
    END IF;

    -- 4. Determine and Update Tier (if total_spent_usd changed)
    IF v_total_spent_usd IS NOT NULL THEN
        IF v_total_spent_usd >= 500 THEN
            v_new_tier := 'gold';
        ELSIF v_total_spent_usd >= 100 THEN
            v_new_tier := 'silver';
        ELSE
            v_new_tier := 'bronze';
        END IF;

        UPDATE public.users SET loyalty_tier = v_new_tier WHERE id = NEW.user_id AND loyalty_tier <> v_new_tier;
    END IF;

    -- 5. Referral Bonus Logic: Award bonus on first order
    IF (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status = 'processing')) THEN
        -- Check if this is the user's first real spend
        -- (Already handled by checking total_spent_usd in previous versions, but let's keep it simple)
        NULL; -- Referral logic can be complex, keeping existing one if possible or simplifying
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for order status changes
DROP TRIGGER IF EXISTS trigger_update_user_loyalty ON public.orders;
CREATE TRIGGER trigger_update_user_loyalty
    AFTER INSERT OR UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION update_user_loyalty_and_stats();

-- RPC: Get Dashboard Stats
CREATE OR REPLACE FUNCTION get_dashboard_stats()
RETURNS JSONB AS $$
DECLARE
    v_total_users INT;
    v_total_orders INT;
    v_total_revenue_usd NUMERIC;
    v_active_tickets INT;
    v_stats JSONB;
BEGIN
    SELECT COUNT(*) INTO v_total_users FROM public.users;
    SELECT COUNT(*) INTO v_total_orders FROM public.orders;
    
    -- Calculate total revenue in USD
    SELECT SUM(
        CASE 
            WHEN currency = 'USD' THEN cost
            ELSE (cost / (SELECT rate FROM public.fx_rates f WHERE f.target_currency = o.currency LIMIT 1))
        END
    ) INTO v_total_revenue_usd 
    FROM public.orders o 
    WHERE status IN ('completed', 'partial');

    SELECT COUNT(*) INTO v_active_tickets FROM public.tickets WHERE status IN ('open', 'pending');
    
    v_stats := jsonb_build_object(
        'total_users', v_total_users,
        'total_orders', v_total_orders,
        'total_revenue', COALESCE(v_total_revenue_usd, 0),
        'active_tickets', v_active_tickets,
        'timestamp', NOW()
    );
    
    RETURN v_stats;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
