-- Restore referral logic in update_user_loyalty_and_stats
CREATE OR REPLACE FUNCTION public.update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_total_spent_usd NUMERIC(15, 6);
    v_order_count INTEGER;
    v_new_tier public.user_loyalty_tier;
    v_user_id UUID;
    v_referred_by UUID;
    v_charge_usd NUMERIC;
BEGIN
    -- Determine user_id and charge_usd based on operation
    IF (TG_OP = 'DELETE') THEN
        v_user_id := OLD.user_id;
        v_charge_usd := 0; -- No charge for deleted orders
    ELSE
        v_user_id := NEW.user_id;
        v_charge_usd := COALESCE(NEW.charge_usd, 0);
    END IF;

    -- 1. Update stats and tier for the user
    -- Calculate total spent net of refunds, using USD values directly
    WITH spent AS (
        SELECT COALESCE(SUM(charge_usd), 0) as gross_spent
        FROM public.orders
        WHERE user_id = v_user_id 
          AND status NOT IN ('cancelled', 'failed', 'refunded')
    ),
    refunds AS (
        SELECT COALESCE(SUM((metadata->>'refund_usd')::NUMERIC), 0) as total_refunds
        FROM public.transactions
        WHERE user_id = v_user_id 
          AND type = 'refund'
          AND status = 'success'
    ),
    counts AS (
        SELECT COUNT(*) as total_orders
        FROM public.orders
        WHERE user_id = v_user_id
    )
    SELECT (spent.gross_spent - refunds.total_refunds), counts.total_orders
    INTO v_total_spent_usd, v_order_count
    FROM spent, refunds, counts;

    -- Tier calculation (Synchronized with bot and standard thresholds)
    v_new_tier := CASE 
        WHEN v_total_spent_usd >= 1000 THEN 'gold'::public.user_loyalty_tier
        WHEN v_total_spent_usd >= 250 THEN 'silver'::public.user_loyalty_tier
        ELSE 'bronze'::public.user_loyalty_tier
    END;

    -- Update the user record and capture referred_by
    UPDATE public.users
    SET 
        total_spent_usd = v_total_spent_usd,
        order_count = v_order_count,
        loyalty_tier = v_new_tier,
        updated_at = NOW()
    WHERE id = v_user_id
    RETURNING referred_by INTO v_referred_by;

    -- 2. Referral Commission Logic (only on terminal success status update)
    -- Logic: If order is completed/partial, award commission to referrer
    IF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status AND NEW.status IN ('completed', 'partial') AND v_referred_by IS NOT NULL) THEN
        DECLARE
            v_bonus_type TEXT;
            v_bonus_value NUMERIC;
            v_referral_config JSONB;
        BEGIN
            -- Try user-specific referral config first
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
                END IF;
            END IF;

            -- If we have a valid bonus value, calculate and award
            IF v_bonus_value > 0 THEN
                DECLARE
                    v_bonus_amount_usd NUMERIC;
                    v_min_order NUMERIC := 0;
                BEGIN
                    -- Check minimum order requirement from config
                    IF v_referral_config IS NOT NULL AND v_referral_config ? 'min_order_for_bonus' THEN
                        v_min_order := (v_referral_config->>'min_order_for_bonus')::NUMERIC;
                    END IF;

                    IF v_charge_usd >= v_min_order THEN
                        IF v_bonus_type = 'percentage' THEN
                            v_bonus_amount_usd := (v_bonus_value / 100) * v_charge_usd;
                        ELSE
                            -- For fixed bonus, we only award it once (on first order)
                            IF v_order_count = 1 THEN
                                v_bonus_amount_usd := v_bonus_value;
                            ELSE
                                v_bonus_amount_usd := 0;
                            END IF;
                        END IF;

                        -- Award Bonus if calculated amount is positive
                        IF v_bonus_amount_usd > 0 THEN
                            -- Use standardized balance increment
                            PERFORM public.increment_balance(v_referred_by, v_bonus_amount_usd);

                            -- Log Transaction of type 'reward'
                            INSERT INTO public.transactions (user_id, type, amount, currency, status, reference, metadata)
                            VALUES (
                                v_referred_by, 
                                'reward', 
                                v_bonus_amount_usd, 
                                'USD', 
                                'success', 
                                'REF-' || NEW.user_id || '-' || NEW.id,
                                jsonb_build_object(
                                    'reason', 'Referral Commission', 
                                    'referee_id', NEW.user_id, 
                                    'order_id', NEW.id,
                                    'commission_pct', CASE WHEN v_bonus_type = 'percentage' THEN v_bonus_value ELSE NULL END
                                )
                            );
                        END IF;
                    END IF;
                END;
            END IF;
        END;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
