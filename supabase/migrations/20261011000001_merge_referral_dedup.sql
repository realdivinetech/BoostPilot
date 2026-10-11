-- merge_users hardening:
--  1. After re-homing referral rows, at most ONE stays active for the
--     survivor. The commission trigger picks bonus_type/bonus_value with
--     "LIMIT 1 ... active = true", which is non-deterministic when the
--     merged account owns several active rows.
--  2. Repointing referred_by can create a mutual (p_to <-> X) referral
--     cycle; cycles ping-pong commission between the two accounts, so
--     the survivor's referrer is cleared when the cycle is detected.
CREATE OR REPLACE FUNCTION public.merge_users(
  p_from UUID,
  p_to UUID,
  p_reason TEXT DEFAULT 'link'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  a public.users%ROWTYPE;
  b public.users%ROWTYPE;
  v_orders INT := 0;
  v_transactions INT := 0;
  v_tickets INT := 0;
  v_balance NUMERIC(15, 6) := 0;
  v_spent NUMERIC(15, 6) := 0;
  v_tier public.user_loyalty_tier;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_from = p_to THEN
    RAISE EXCEPTION 'merge_invalid';
  END IF;

  SELECT * INTO a FROM public.users WHERE id = p_from FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'merge_source_missing'; END IF;
  SELECT * INTO b FROM public.users WHERE id = p_to FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'merge_target_missing'; END IF;

  IF a.auth_user_id IS NOT NULL AND b.auth_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'merge_both_have_email';
  END IF;

  IF b.email IS NULL AND b.auth_user_id IS NULL AND (a.email IS NOT NULL OR a.auth_user_id IS NOT NULL) THEN
    UPDATE public.users
    SET email = NULL, auth_user_id = NULL, email_verified = FALSE, email_linked_at = NULL
    WHERE id = p_from;
  ELSIF b.auth_user_id IS NULL AND a.auth_user_id IS NOT NULL THEN
    UPDATE public.users SET auth_user_id = NULL WHERE id = p_from;
  END IF;

  SELECT COUNT(*) INTO v_orders FROM public.orders WHERE user_id = p_from;
  SELECT COUNT(*) INTO v_transactions FROM public.transactions WHERE user_id = p_from;
  SELECT COUNT(*) INTO v_tickets FROM public.tickets WHERE user_id = p_from;
  v_balance := COALESCE(a.balance, 0);
  v_spent := COALESCE(b.total_spent_usd, 0) + COALESCE(a.total_spent_usd, 0);

  IF v_spent >= 1000 THEN
    v_tier := 'gold';
  ELSIF v_spent >= 250 THEN
    v_tier := 'silver';
  ELSE
    v_tier := 'bronze';
  END IF;

  UPDATE public.users SET
    balance = COALESCE(b.balance, 0) + COALESCE(a.balance, 0),
    spent_balance = COALESCE(b.spent_balance, 0) + COALESCE(a.spent_balance, 0),
    total_spent_usd = v_spent,
    order_count = COALESCE(b.order_count, 0) + COALESCE(a.order_count, 0),
    completed_order_count = COALESCE(b.completed_order_count, 0) + COALESCE(a.completed_order_count, 0),
    loyalty_tier = v_tier,
    risk_score = GREATEST(COALESCE(b.risk_score, 0), COALESCE(a.risk_score, 0)),
    username = COALESCE(NULLIF(b.username, ''), a.username),
    first_name = COALESCE(NULLIF(b.first_name, ''), a.first_name),
    last_name = COALESCE(NULLIF(b.last_name, ''), a.last_name),
    photo_url = COALESCE(NULLIF(b.photo_url, ''), a.photo_url),
    email = COALESCE(b.email, a.email),
    auth_user_id = COALESCE(b.auth_user_id, a.auth_user_id),
    email_verified = COALESCE(b.email_verified, FALSE) OR COALESCE(a.email_verified, FALSE),
    email_linked_at = COALESCE(b.email_linked_at, a.email_linked_at),
    terms_accepted = COALESCE(b.terms_accepted, FALSE) OR COALESCE(a.terms_accepted, FALSE),
    ndpr_consent = COALESCE(b.ndpr_consent, FALSE) OR COALESCE(a.ndpr_consent, FALSE),
    consent_date = COALESCE(b.consent_date, a.consent_date),
    last_seen = GREATEST(COALESCE(b.last_seen, a.last_seen, NOW()), COALESCE(a.last_seen, b.last_seen, NOW())),
    referred_by = CASE
      WHEN b.referred_by = p_from THEN NULL
      ELSE COALESCE(b.referred_by, CASE WHEN a.referred_by = p_to THEN NULL ELSE a.referred_by END)
    END
  WHERE id = p_to;

  UPDATE public.referrals SET owner_user_id = p_to WHERE owner_user_id = p_from;
  UPDATE public.users SET referred_by = p_to WHERE referred_by = p_from AND id <> p_to;

  WITH ranked AS (
    SELECT code,
           ROW_NUMBER() OVER (
             ORDER BY (code IS NOT DISTINCT FROM b.referral_code) DESC, created_at, code
           ) AS rn
    FROM public.referrals
    WHERE owner_user_id = p_to AND active IS TRUE
  )
  UPDATE public.referrals r
  SET active = FALSE
  FROM ranked k
  WHERE r.code = k.code AND k.rn > 1;

  UPDATE public.users u
  SET referred_by = NULL
  WHERE u.id = p_to
    AND u.referred_by IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.users x
      WHERE x.id = u.referred_by AND x.referred_by = p_to
    );

  DELETE FROM public.favorites f
  USING public.favorites keep
  WHERE f.user_id = p_from
    AND keep.user_id = p_to
    AND keep.service_id = f.service_id;

  UPDATE public.transactions SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.orders SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.tickets SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.notifications SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.promo_usages SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.favorites SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.idempotency_keys SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.crypto_payments SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.announcement_views SET user_id = p_to WHERE user_id = p_from;

  INSERT INTO public.audit_logs (actor_type, actor_id, action, entity_type, entity_id, before_state, after_state)
  VALUES (
    'system',
    'merge_users',
    'account_merge',
    'users',
    p_to,
    jsonb_build_object(
      'absorbed_id', p_from,
      'absorbed_email', a.email,
      'absorbed_telegram_id', a.telegram_id,
      'absorbed_balance', a.balance
    ),
    jsonb_build_object(
      'reason', p_reason,
      'balance_moved', a.balance,
      'orders_moved', v_orders,
      'transactions_moved', v_transactions,
      'tickets_moved', v_tickets
    )
  );

  DELETE FROM public.users WHERE id = p_from;

  RETURN jsonb_build_object(
    'merged_into', p_to,
    'absorbed', p_from,
    'balance_moved', v_balance,
    'orders_moved', v_orders,
    'transactions_moved', v_transactions,
    'tickets_moved', v_tickets
  );
END;
$$;

REVOKE ALL ON FUNCTION public.merge_users(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_users(UUID, UUID, TEXT) TO service_role;
