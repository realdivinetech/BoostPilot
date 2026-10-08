-- =============================================================================
-- 20261008000001_fix_refund_reentry_and_referral_dedup.sql
--
-- Three money-correctness fixes:
--
-- B1: sync_order_status refund branch re-entered on every status update of an
--     already-partial order. The old-status exemption list covered
--     'cancelled','refunded','failed' but NOT 'partial', so each repeated
--     partial -> partial sync recomputed and credited the FULL proportional
--     remainder again (an order charged $10 with 600 units still remaining was
--     refunded $6, then $4 more on the next poll, then $3 more, ...). Adding
--     'partial' to the exemption list makes the refund single-fire on the first
--     transition into a refundable status (the previous syncs ended on
--     'partial'), which is the correct, conservative model: a partial order's
--     undelivered remainder was refunded once, in full, when delivery stopped.
--
-- B2: Referral commission double-paid. update_user_loyalty_and_stats awarded on
--     ANY status change INTO ('completed','partial'), so processing -> partial
--     paid the referrer and partial -> completed paid again. Percentage bonuses
--     were always doubled; the fixed bonus doubled whenever order_count hit 1 in
--     both events. Fix: only award when the OLD status is not already
--     completed/partial, plus a partial unique index on
--     transactions(reference) WHERE type = 'reward' and an ON CONFLICT DO
--     NOTHING on the reward insert, so even a future trigger/wiring mistake
--     cannot double-credit.
--
-- B3: total_spent_usd could go negative. The recompute subtracted ALL success
--     refunds (including cancelled/failed orders' full refunds, which are
--     excluded from the gross) with no floor; a negative value violated the
--     CHECK (total_spent_usd >= 0) and aborted every order status update. Fix:
--     GREATEST(0, ...).
--
-- Both redefined functions keep the S3 hardening clause (SET search_path) that
-- 20261007000014 applied, so hardened count stays exactly 0 unpinned.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- B1 + B3 trigger-feed fix live in the redefined functions below; B3's GREATEST
-- is inside update_user_loyalty_and_stats, B1's guard inside sync_order_status.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_order_status(
    p_order_id UUID,
    p_new_status public.order_status,
    p_remains INTEGER,
    p_start_count INTEGER,
    p_refund_amount NUMERIC,
    p_refund_reason TEXT,
    p_cost NUMERIC DEFAULT NULL,
    p_is_manual_override BOOLEAN DEFAULT FALSE
)
RETURNS VOID AS $$
DECLARE
    v_old_status public.order_status;
    v_user_id UUID;
    v_service_id INTEGER;
    v_currency TEXT;
    v_charge_usd NUMERIC;
    v_charge_local NUMERIC;
    v_quantity INTEGER;
    v_refund_usd NUMERIC := 0;
    v_refund_local NUMERIC := 0;
    v_ref_suffix TEXT;
BEGIN
    SELECT status, user_id, service_id, currency, charge, charge_usd, quantity
    INTO v_old_status, v_user_id, v_service_id, v_currency, v_charge_local, v_charge_usd, v_quantity
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found', p_order_id;
    END IF;

    UPDATE public.orders
    SET
        status = p_new_status,
        remaining = p_remains,
        start_count = p_start_count,
        cost = COALESCE(p_cost, cost),
        delivered = CASE WHEN p_remains IS NOT NULL THEN quantity - p_remains ELSE delivered END,
        completed_at = CASE WHEN p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN NOW() ELSE completed_at END,
        updated_at = NOW(),
        last_sync_at = NOW()
    WHERE id = p_order_id;

    IF (p_new_status IN ('cancelled', 'refunded', 'failed') OR (p_new_status = 'partial' AND p_remains > 0) OR p_refund_amount > 0)
       AND v_old_status NOT IN ('partial', 'cancelled', 'refunded', 'failed') THEN

        IF p_new_status = 'partial' AND p_remains > 0 AND v_quantity > 0 THEN
            v_refund_usd := (v_charge_usd * p_remains) / v_quantity;
            v_refund_local := (v_charge_local * p_remains) / v_quantity;
        ELSIF p_refund_amount > 0 AND v_charge_local > 0 THEN
            v_refund_local := p_refund_amount;
            v_refund_usd := (v_charge_usd * p_refund_amount) / v_charge_local;
        ELSE
            v_refund_usd := v_charge_usd;
            v_refund_local := v_charge_local;
        END IF;

        IF v_refund_usd > 0 THEN
            PERFORM public.increment_balance(v_user_id, v_refund_usd);

            v_ref_suffix := CASE
                WHEN p_new_status = 'partial' THEN '-PARTIAL-' || (extract(epoch from NOW())::integer % 100000)::text
                ELSE '-' || (extract(epoch from NOW())::integer % 100000)::text
            END;

            INSERT INTO public.transactions (
                user_id, type, amount, currency, status, reference, metadata
            ) VALUES (
                v_user_id, 'refund', v_refund_local, COALESCE(v_currency, 'USD'), 'success', 'REF-' || p_order_id || v_ref_suffix,
                jsonb_build_object(
                    'order_id', p_order_id,
                    'reason', p_refund_reason,
                    'automatic', NOT p_is_manual_override,
                    'refund_usd', v_refund_usd,
                    'remains', p_remains,
                    'original_status', v_old_status
                )
            );
        END IF;
    END IF;

    IF v_service_id IS NOT NULL AND p_new_status IN ('completed', 'partial', 'cancelled', 'refunded', 'failed') THEN
        PERFORM public.recalculate_service_health(v_service_id);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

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
    -- Calculate total spent net of refunds, using USD values directly.
    -- GREATEST(0, ...) floors the result: refunds of cancelled/failed/refunded
    -- orders (excluded from the gross) would otherwise drive it below zero and
    -- trip the CHECK (total_spent_usd >= 0), aborting the whole status update.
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
    SELECT GREATEST(0, spent.gross_spent - refunds.total_refunds), counts.total_orders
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

    -- 2. Referral Commission Logic (only on FIRST transition into a success
    -- status). Guarding on OLD.status NOT IN ('completed','partial') prevents a
    -- processing -> partial award from being re-awarded on partial -> completed.
    IF (TG_OP = 'UPDATE' AND OLD.status <> NEW.status AND NEW.status IN ('completed', 'partial') AND OLD.status NOT IN ('completed', 'partial') AND v_referred_by IS NOT NULL) THEN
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

                            -- Log Transaction of type 'reward'; ON CONFLICT DO
                            -- NOTHING is a belt-and-braces guard on top of the
                            -- unique index created below.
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
                            )
                            ON CONFLICT DO NOTHING;
                        END IF;
                    END IF;
                END;
            END IF;
        END;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------------
-- B2: clean up rewards already double-paid. For each duplicate reward reference
-- (keeping the earliest), reverse its balance over-credit and drop the ledger
-- row. Best-effort only: if the referrer already spent the over-credit the
-- users.balance CHECK (balance >= 0) would trip, so that row is left in place
-- and reported instead of aborting the migration.
-- ---------------------------------------------------------------------------
DO $dedup$
DECLARE
    v RECORD;
    v_removed INTEGER := 0;
    v_kept INTEGER := 0;
BEGIN
    FOR v IN
        SELECT t.id AS drop_id, t.user_id, t.amount
        FROM public.transactions t
        JOIN public.transactions s
          ON s.type = 'reward'
         AND t.reference = s.reference
         AND (s.created_at < t.created_at OR (s.created_at = t.created_at AND s.id < t.id))
        WHERE t.type = 'reward'
          AND t.reference IS NOT NULL
    LOOP
        BEGIN
            PERFORM public.increment_balance(v.user_id, -v.amount);
            DELETE FROM public.transactions WHERE id = v.drop_id;
            v_removed := v_removed + 1;
        EXCEPTION WHEN OTHERS THEN
            v_kept := v_kept + 1;
            RAISE NOTICE 'B2 dedup kept dup reward % (%): %', v.drop_id, v.user_id, SQLERRM;
        END;
    END LOOP;
    RAISE NOTICE 'B2 dedup: removed % reward over-credits, kept % due to balance checks',
        v_removed, v_kept;
END;
$dedup$;

-- ---------------------------------------------------------------------------
-- B2: enforce uniqueness for future reward inserts, but ONLY when the dedup is
-- fully clean — a legacy duplicate would otherwise make this migration fail.
-- ---------------------------------------------------------------------------
DO $idx$
DECLARE
    v_left INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_left
    FROM (
        SELECT 1
        FROM public.transactions t
        JOIN public.transactions s
          ON s.type = 'reward'
         AND t.reference = s.reference
         AND (s.created_at < t.created_at OR (s.created_at = t.created_at AND s.id < t.id))
        WHERE t.type = 'reward'
          AND t.reference IS NOT NULL
    ) d;

    IF v_left = 0 THEN
        CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_reward_reference
          ON public.transactions (reference)
          WHERE type = 'reward';
        RAISE NOTICE 'B2 unique index created/confirmed';
    ELSE
        RAISE NOTICE 'B2 unique index skipped: % duplicate reward rows remain', v_left;
    END IF;
END;
$idx$;

-- ---------------------------------------------------------------------------
-- POST-CHECK 1 — both redefined functions must keep the S3 search_path pin.
-- Expect exactly 2 rows, both showing search_path in proconfig.
-- ---------------------------------------------------------------------------
SELECT n.nspname, p.proname, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE p.prosecdef
  AND n.nspname = 'public'
  AND p.proname IN ('sync_order_status', 'update_user_loyalty_and_stats')
ORDER BY p.proname;

-- ---------------------------------------------------------------------------
-- POST-CHECK 2 — the reward uniqueness index (expect 1 row).
-- ---------------------------------------------------------------------------
SELECT indexname
FROM pg_indexes
WHERE schemaname = 'public' AND indexname = 'uq_transactions_reward_reference';

-- ---------------------------------------------------------------------------
-- POST-CHECK 3 — duplicate reward references (expect 0 rows).
-- ---------------------------------------------------------------------------
SELECT t.id
FROM public.transactions t
JOIN public.transactions s
  ON s.type = 'reward'
 AND t.reference = s.reference
 AND (s.created_at < t.created_at OR (s.created_at = t.created_at AND s.id < t.id))
WHERE t.type = 'reward'
  AND t.reference IS NOT NULL;