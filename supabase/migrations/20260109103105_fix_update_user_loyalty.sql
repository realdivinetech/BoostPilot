DO $$
BEGIN
    DROP FUNCTION IF EXISTS public.update_user_loyalty_and_stats() CASCADE;
    
    EXECUTE $func$
    CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
    RETURNS TRIGGER AS $body$
    DECLARE
        v_cost_usd NUMERIC;
        v_total_spent_usd NUMERIC;
        v_new_tier public.user_loyalty_tier;
        v_refund_usd NUMERIC := 0;
        v_currency TEXT;
        v_referred_by UUID;
    BEGIN
        v_currency := COALESCE(NEW.currency, 'USD');

        -- 1. Calculate USD equivalent of what the user was charged
        IF v_currency = 'USD' THEN
            v_cost_usd := NEW.charge;
        ELSE
            -- NEW.charge is in user currency, convert back to USD using the rate
            SELECT (NEW.charge / NULLIF(rate, 0)) INTO v_cost_usd 
            FROM public.fx_rates 
            WHERE target_currency = v_currency 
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
            RETURNING total_spent_usd, referred_by INTO v_total_spent_usd, v_referred_by;
            
            -- Referral Bonus Logic (Awarded on Order Placement/Charge)
            IF v_referred_by IS NOT NULL AND v_cost_usd > 0 THEN
                DECLARE
                    v_bonus_type TEXT;
                    v_bonus_value NUMERIC;
                    v_referral_config JSONB;
                BEGIN
                    -- 1. Try to get user-specific referral config
                    SELECT bonus_type, bonus_value INTO v_bonus_type, v_bonus_value
                    FROM public.referrals 
                    WHERE owner_user_id = v_referred_by AND active = true 
                    LIMIT 1;

                    -- 2. Fallback to global config if not found
                    IF v_bonus_type IS NULL THEN
                        SELECT value INTO v_referral_config FROM public.settings WHERE key = 'referral_config';
                        IF v_referral_config IS NOT NULL THEN
                            v_bonus_type := v_referral_config->>'bonus_type';
                            v_bonus_value := (v_referral_config->>'bonus_value')::NUMERIC;
                        END IF;
                    END IF;

                    IF v_bonus_value > 0 THEN
                        DECLARE
                            v_bonus_amount_usd NUMERIC;
                            v_min_order NUMERIC := 0;
                        BEGIN
                            -- Check minimum order requirement
                            IF v_referral_config IS NOT NULL AND v_referral_config ? 'min_order_for_bonus' THEN
                                v_min_order := (v_referral_config->>'min_order_for_bonus')::NUMERIC;
                            END IF;

                            IF v_cost_usd >= v_min_order THEN
                                IF v_bonus_type = 'percentage' THEN
                                    v_bonus_amount_usd := (v_bonus_value / 100) * v_cost_usd;
                                ELSE
                                    -- For fixed bonus, we only award it once (on first order)
                                    IF (v_total_spent_usd - v_cost_usd) <= 0 THEN
                                        v_bonus_amount_usd := v_bonus_value;
                                    ELSE
                                        v_bonus_amount_usd := 0;
                                    END IF;
                                END IF;

                                IF v_bonus_amount_usd > 0 THEN
                                    -- Award Bonus
                                    PERFORM public.increment_balance(v_referred_by, v_bonus_amount_usd);

                                    -- Log Transaction
                                    INSERT INTO public.transactions (user_id, type, amount, currency, status, reference, metadata)
                                    VALUES (
                                        v_referred_by, 
                                        'reward', 
                                        v_bonus_amount_usd, 
                                        'USD', 
                                        'success', 
                                        'REF-' || NEW.user_id || '-' || NEW.id,
                                        jsonb_build_object('reason', 'Referral Commission', 'referee_id', NEW.user_id, 'order_id', NEW.id)
                                    );
                                END IF;
                            END IF;
                        END;
                    END IF;
                END;
            END IF;
        
        -- 3. Handle UPDATE (Status Change)
        ELSIF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status) THEN
            -- If status moves to a terminal "unspent" state, subtract from totals
            IF NEW.status IN ('cancelled', 'failed', 'refunded') THEN
                -- Calculate the USD equivalent of the refund
                SELECT SUM(
                    CASE 
                        WHEN t.currency = 'USD' THEN t.amount
                        ELSE (t.amount / NULLIF((SELECT rate FROM public.fx_rates f WHERE f.target_currency = t.currency LIMIT 1), 0))
                    END
                ) INTO v_refund_usd
                FROM public.transactions t
                WHERE t.metadata->>'order_id' = NEW.id::text AND t.type = 'refund';
                
                v_refund_usd := COALESCE(v_refund_usd, 0);

                UPDATE public.users
                SET 
                    spent_balance = GREATEST(0, spent_balance - v_refund_usd),
                    total_spent_usd = GREATEST(0, total_spent_usd - v_refund_usd)
                WHERE id = NEW.user_id
                RETURNING total_spent_usd INTO v_total_spent_usd;
            END IF;
        END IF;

        -- 4. Determine and Update Tier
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

        RETURN NEW;
    END;
    $body$ LANGUAGE plpgsql SECURITY DEFINER;
    $func$;

    DROP TRIGGER IF EXISTS on_order_created_stats ON public.orders;
    CREATE TRIGGER on_order_created_stats
        AFTER INSERT OR UPDATE ON public.orders
        FOR EACH ROW
        EXECUTE FUNCTION public.update_user_loyalty_and_stats();
END $$;
