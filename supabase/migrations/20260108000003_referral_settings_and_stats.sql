-- 1. Initialize global referral settings
INSERT INTO public.settings (key, value, description)
VALUES (
    'referral_config',
    '{"commission_pct": 10.0, "bonus_type": "percentage", "bonus_value": 10.0, "min_order_for_bonus": 0.0}'::jsonb,
    'Global referral program configuration'
)
ON CONFLICT (key) DO NOTHING;

-- 2. Create a view for comprehensive user referral statistics
CREATE OR REPLACE VIEW public.user_referral_stats AS
SELECT 
    u.id AS user_id,
    COUNT(r.id) AS referral_count,
    COALESCE(SUM(r.total_spent_usd), 0) AS total_referral_invested_usd
FROM 
    public.users u
LEFT JOIN 
    public.users r ON r.referred_by = u.id
GROUP BY 
    u.id;

-- 3. Update the loyalty and stats trigger to use global settings if user-specific setting is missing
CREATE OR REPLACE FUNCTION update_user_loyalty_and_stats()
RETURNS TRIGGER AS $$
DECLARE
    v_cost_usd NUMERIC;
    v_total_spent_usd NUMERIC;
    v_new_tier public.user_loyalty_tier;
    v_refund_usd NUMERIC := 0;
    v_referred_by UUID;
BEGIN
    -- Only proceed if status changed to a "done" state
    IF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status AND NEW.status IN ('completed', 'partial')) THEN
        -- Calculate USD cost of this order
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

        -- Get refund amount and normalize to USD
        SELECT SUM(
            CASE 
                WHEN currency = 'USD' THEN amount
                ELSE (amount / (SELECT rate FROM public.fx_rates f WHERE f.target_currency = t.currency LIMIT 1))
            END
        ) INTO v_refund_usd
        FROM public.transactions t
        WHERE metadata->>'order_id' = NEW.id::text AND type = 'refund';

        -- Update users table
        UPDATE public.users
        SET 
            spent_balance = COALESCE(spent_balance, 0) + (v_cost_usd - COALESCE(v_refund_usd, 0)),
            total_spent_usd = COALESCE(total_spent_usd, 0) + v_cost_usd
        WHERE id = NEW.user_id
        RETURNING total_spent_usd, referred_by INTO v_total_spent_usd, v_referred_by;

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

        -- Referral Bonus Logic: Award bonus
        IF v_referred_by IS NOT NULL THEN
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
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
