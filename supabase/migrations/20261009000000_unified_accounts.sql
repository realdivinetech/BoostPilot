-- =============================================================
-- Unified accounts: website (email / Telegram Login) and the
-- Telegram miniapp share ONE public.users row per human.
--
--  * users.telegram_id becomes optional (email-only accounts)
--  * users gains an auth.users bridge + website session version
--  * link_challenges stores one-time hashed Telegram link codes
--  * RPCs: claim_link_challenge / confirm_link_challenge / merge_users
-- =============================================================

-- 1. Optional Telegram identity ---------------------------------
ALTER TABLE public.users ALTER COLUMN telegram_id DROP NOT NULL;
-- UNIQUE stays in place: NULLs never collide in Postgres.

-- Email resolves logins case-insensitively and uniquely. Wrapped so a
-- live database with pre-existing case-insensitive duplicates does not
-- abort the whole migration (the NOTICE tells you to dedupe first).
DO $$
BEGIN
  CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uniq
    ON public.users (lower(email)) WHERE email IS NOT NULL;
EXCEPTION
  WHEN unique_violation THEN
    RAISE NOTICE 'users_email_lower_uniq skipped: duplicate case-insensitive emails exist - dedupe, then create it manually.';
END $$;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE, -- auth.users(id)
  ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS telegram_linked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_linked_at TIMESTAMPTZ;

-- 2. One-time Telegram link codes (SHA-256 hashed at rest) ------
CREATE TABLE IF NOT EXISTS public.link_challenges (
  code_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  claimed_telegram_id BIGINT
);

CREATE INDEX IF NOT EXISTS link_challenges_user_idx
  ON public.link_challenges(user_id, created_at DESC);

ALTER TABLE public.link_challenges ENABLE ROW LEVEL SECURITY;
-- no policies => service-role only

ALTER TABLE public.link_challenges
  ADD COLUMN IF NOT EXISTS claimed_telegram_id BIGINT;

-- 3. Helpers ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.sha256_hex(p_text TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT encode(digest(p_text, 'sha256'), 'hex')
$$;

REVOKE ALL ON FUNCTION public.sha256_hex(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sha256_hex(TEXT) TO service_role;

-- 4. merge_users ------------------------------------------------
-- Absorbs p_from into p_to (p_to survives). Row-locks both sides,
-- moves money + lifetime stats, repoints every FK, audits, deletes.
-- Any FK we forgot => DELETE fails => the whole transaction rolls
-- back, so a partial merge can never be committed.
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

  -- Two email credentials cannot share one row: refuse and let the
  -- caller unlink one side first.
  IF a.auth_user_id IS NOT NULL AND b.auth_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'merge_both_have_email';
  END IF;

  -- Unique credentials must move one row at a time: release them on
  -- the source BEFORE the survivor adopts them (a/b are snapshots, so
  -- the survivor UPDATE below still sees the original values). Skip
  -- when the survivor keeps its own email/auth pair.
  IF b.email IS NULL AND b.auth_user_id IS NULL AND (a.email IS NOT NULL OR a.auth_user_id IS NOT NULL) THEN
    UPDATE public.users
    SET email = NULL, auth_user_id = NULL, email_verified = FALSE, email_linked_at = NULL
    WHERE id = p_from;
  ELSIF b.auth_user_id IS NULL AND a.auth_user_id IS NOT NULL THEN
    UPDATE public.users SET auth_user_id = NULL WHERE id = p_from;
  END IF;

  -- Snapshot stats we merge and return.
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

  -- Money + lifetime stats onto the survivor (explicit old values).
  UPDATE public.users SET
    balance = COALESCE(b.balance, 0) + COALESCE(a.balance, 0),
    spent_balance = COALESCE(b.spent_balance, 0) + COALESCE(a.spent_balance, 0),
    total_spent_usd = v_spent,
    order_count = COALESCE(b.order_count, 0) + COALESCE(a.order_count, 0),
    completed_order_count = COALESCE(b.completed_order_count, 0) + COALESCE(a.completed_order_count, 0),
    loyalty_tier = v_tier,
    risk_score = GREATEST(COALESCE(b.risk_score, 0), COALESCE(a.risk_score, 0)),
    -- Profile fields: survivor keeps its own, inherits empties.
    username = COALESCE(NULLIF(b.username, ''), a.username),
    first_name = COALESCE(NULLIF(b.first_name, ''), a.first_name),
    last_name = COALESCE(NULLIF(b.last_name, ''), a.last_name),
    photo_url = COALESCE(NULLIF(b.photo_url, ''), a.photo_url),
    -- Email sign-in credential transfers when survivor has none.
    email = COALESCE(b.email, a.email),
    auth_user_id = COALESCE(b.auth_user_id, a.auth_user_id),
    email_verified = COALESCE(b.email_verified, FALSE) OR COALESCE(a.email_verified, FALSE),
    email_linked_at = COALESCE(b.email_linked_at, a.email_linked_at),
    terms_accepted = COALESCE(b.terms_accepted, FALSE) OR COALESCE(a.terms_accepted, FALSE),
    ndpr_consent = COALESCE(b.ndpr_consent, FALSE) OR COALESCE(a.ndpr_consent, FALSE),
    consent_date = COALESCE(b.consent_date, a.consent_date),
    last_seen = GREATEST(COALESCE(b.last_seen, a.last_seen, NOW()), COALESCE(a.last_seen, b.last_seen, NOW())),
    -- Referral lineage: survivor keeps its referrer; never self-point.
    referred_by = CASE
      WHEN b.referred_by = p_from THEN NULL
      ELSE COALESCE(b.referred_by, CASE WHEN a.referred_by = p_to THEN NULL ELSE a.referred_by END)
    END
  WHERE id = p_to;

  -- Referral rows owned by the source follow the survivor.
  UPDATE public.referrals SET owner_user_id = p_to WHERE owner_user_id = p_from;
  -- Other users who were referred by the source now refer to the survivor.
  UPDATE public.users SET referred_by = p_to WHERE referred_by = p_from AND id <> p_to;

  -- Favorites: (user_id, service_id) is unique - drop duplicates first.
  DELETE FROM public.favorites f
  USING public.favorites keep
  WHERE f.user_id = p_from
    AND keep.user_id = p_to
    AND keep.service_id = f.service_id;

  -- Repoint every user-owned row.
  UPDATE public.transactions SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.orders SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.tickets SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.notifications SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.promo_usages SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.favorites SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.idempotency_keys SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.crypto_payments SET user_id = p_to WHERE user_id = p_from;
  UPDATE public.announcement_views SET user_id = p_to WHERE user_id = p_from;

  -- Audit trail before the source disappears.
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

  -- Any FK we missed aborts the transaction here (safe failure).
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

-- 5. claim_link_challenge ---------------------------------------
-- Bot side: user tapped t.me/<bot>?start=link_<code>.
-- Returns one of: linked / confirm_required / invalid / expired /
-- used / already_linked_elsewhere / error (with .message).
CREATE OR REPLACE FUNCTION public.claim_link_challenge(
  p_code_hash TEXT,
  p_telegram_id BIGINT,
  p_username TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ch public.link_challenges%ROWTYPE;
  tgt public.users%ROWTYPE;
  exi public.users%ROWTYPE;
  v_orders INT := 0;
  v_balance NUMERIC(15, 6) := 0;
  v_empty BOOLEAN := FALSE;
BEGIN
  SELECT * INTO ch FROM public.link_challenges WHERE code_hash = p_code_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid'); END IF;
  IF ch.consumed_at IS NOT NULL THEN RETURN jsonb_build_object('status', 'used'); END IF;
  IF ch.expires_at < NOW() THEN RETURN jsonb_build_object('status', 'expired'); END IF;

  SELECT * INTO tgt FROM public.users WHERE id = ch.user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid'); END IF;

  IF tgt.telegram_id IS NOT NULL AND tgt.telegram_id <> p_telegram_id THEN
    RETURN jsonb_build_object('status', 'already_linked_elsewhere');
  END IF;

  SELECT * INTO exi FROM public.users WHERE telegram_id = p_telegram_id FOR UPDATE;

  -- Fresh Telegram identity (or re-claim of the same row): attach.
  IF NOT FOUND OR exi.id = tgt.id THEN
    UPDATE public.users
    SET telegram_id = p_telegram_id,
        telegram_linked_at = NOW(),
        username = COALESCE(NULLIF(p_username, ''), username),
        last_seen = NOW()
    WHERE id = tgt.id;
    UPDATE public.link_challenges SET consumed_at = NOW() WHERE code_hash = p_code_hash;
    RETURN jsonb_build_object(
      'status', 'linked',
      'empty_merge', FALSE,
      'target_id', tgt.id,
      'target_email', tgt.email
    );
  END IF;

  -- A separate row already owns this Telegram account: measure it.
  SELECT COUNT(*) INTO v_orders FROM public.orders WHERE user_id = exi.id;
  v_balance := COALESCE(exi.balance, 0);
  v_empty := v_balance <= 0.0001
    AND v_orders = 0
    AND NOT EXISTS (
      SELECT 1 FROM public.transactions WHERE user_id = exi.id AND abs(amount) > 0.0001
    )
    AND NOT EXISTS (SELECT 1 FROM public.tickets WHERE user_id = exi.id);

  IF v_empty THEN
    -- Throwaway bot row: absorb it silently (nothing of value there).
    BEGIN
      PERFORM public.merge_users(exi.id, tgt.id, 'link_empty_bot_row');
    EXCEPTION WHEN OTHERS THEN
      RETURN jsonb_build_object('status', 'error', 'message', SQLERRM);
    END;

    UPDATE public.users
    SET telegram_id = p_telegram_id,
        telegram_linked_at = NOW(),
        username = COALESCE(NULLIF(p_username, ''), username),
        last_seen = NOW()
    WHERE id = tgt.id;
    UPDATE public.link_challenges SET consumed_at = NOW() WHERE code_hash = p_code_hash;
    RETURN jsonb_build_object(
      'status', 'linked',
      'empty_merge', TRUE,
      'target_id', tgt.id,
      'target_email', tgt.email
    );
  END IF;

  -- Valuable bot row: require explicit confirmation in the chat.
  -- Bind the pending Confirm to the account that opened the deep link
  -- so a forwarded Confirm button cannot attach a different identity.
  UPDATE public.link_challenges
  SET claimed_telegram_id = p_telegram_id
  WHERE code_hash = p_code_hash;

  RETURN jsonb_build_object(
    'status', 'confirm_required',
    'target_id', tgt.id,
    'target_email', tgt.email,
    'existing_balance', v_balance,
    'existing_orders', v_orders,
    'existing_created', exi.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_link_challenge(TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_link_challenge(TEXT, BIGINT, TEXT) TO service_role;

-- 6. confirm_link_challenge -------------------------------------
-- Pressing the bot's Confirm button: the code proves the website
-- session, the button press proves control of the Telegram account.
CREATE OR REPLACE FUNCTION public.confirm_link_challenge(
  p_code_hash TEXT,
  p_telegram_id BIGINT,
  p_username TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ch public.link_challenges%ROWTYPE;
  tgt public.users%ROWTYPE;
  exi public.users%ROWTYPE;
  v_result JSONB;
BEGIN
  SELECT * INTO ch FROM public.link_challenges WHERE code_hash = p_code_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid'); END IF;
  IF ch.consumed_at IS NOT NULL THEN RETURN jsonb_build_object('status', 'used'); END IF;
  IF ch.expires_at < NOW() THEN RETURN jsonb_build_object('status', 'expired'); END IF;
  -- The Confirm press must come from the same Telegram account that
  -- opened the deep link (blocks forwarded Confirm buttons).
  IF ch.claimed_telegram_id IS NOT NULL AND ch.claimed_telegram_id <> p_telegram_id THEN
    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  SELECT * INTO tgt FROM public.users WHERE id = ch.user_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid'); END IF;

  IF tgt.telegram_id IS NOT NULL AND tgt.telegram_id <> p_telegram_id THEN
    RETURN jsonb_build_object('status', 'already_linked_elsewhere');
  END IF;

  SELECT * INTO exi FROM public.users WHERE telegram_id = p_telegram_id FOR UPDATE;

  IF NOT FOUND OR exi.id = tgt.id THEN
    UPDATE public.users
    SET telegram_id = p_telegram_id,
        telegram_linked_at = NOW(),
        username = COALESCE(NULLIF(p_username, ''), username),
        last_seen = NOW()
    WHERE id = tgt.id;
    UPDATE public.link_challenges SET consumed_at = NOW() WHERE code_hash = p_code_hash;
    RETURN jsonb_build_object(
      'status', 'linked',
      'empty_merge', FALSE,
      'target_id', tgt.id,
      'target_email', tgt.email
    );
  END IF;

  -- Full merge: absorb the bot row into the website account.
  BEGIN
    v_result := public.merge_users(exi.id, tgt.id, 'link_confirmed');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%merge_both_have_email%' THEN
      RETURN jsonb_build_object('status', 'both_have_email');
    END IF;
    RETURN jsonb_build_object('status', 'error', 'message', SQLERRM);
  END;

  UPDATE public.users
  SET telegram_id = p_telegram_id,
      telegram_linked_at = NOW(),
      username = COALESCE(NULLIF(p_username, ''), username),
      last_seen = NOW()
  WHERE id = tgt.id;
  UPDATE public.link_challenges SET consumed_at = NOW() WHERE code_hash = p_code_hash;

  RETURN v_result || jsonb_build_object(
    'status', 'merged',
    'target_id', tgt.id,
    'target_email', tgt.email
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_link_challenge(TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_link_challenge(TEXT, BIGINT, TEXT) TO service_role;

-- 7. Telegram deep-link sign-in codes (website login without the
--    Login Widget - the bot claim replaces the widget's message).
CREATE TABLE IF NOT EXISTS public.login_challenges (
  code_hash TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  telegram_id BIGINT,
  username TEXT,
  first_name TEXT,
  last_name TEXT,
  photo_url TEXT
);

CREATE INDEX IF NOT EXISTS login_challenges_expiry_idx
  ON public.login_challenges (expires_at);

ALTER TABLE public.login_challenges ENABLE ROW LEVEL SECURITY;
-- no policies => service-role only

-- 8. claim_login_challenge ---------------------------------------
-- Bot side: user tapped t.me/<bot>?start=login_<code>. The deep link
-- proves control of the Telegram account; the code proves control of
-- the browser session that generated it.
CREATE OR REPLACE FUNCTION public.claim_login_challenge(
  p_code_hash TEXT,
  p_telegram_id BIGINT,
  p_username TEXT DEFAULT NULL,
  p_first_name TEXT DEFAULT NULL,
  p_last_name TEXT DEFAULT NULL,
  p_photo_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ch public.login_challenges%ROWTYPE;
BEGIN
  SELECT * INTO ch FROM public.login_challenges WHERE code_hash = p_code_hash FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'invalid'); END IF;
  IF ch.consumed_at IS NOT NULL THEN RETURN jsonb_build_object('status', 'used'); END IF;
  IF ch.expires_at < NOW() THEN RETURN jsonb_build_object('status', 'expired'); END IF;

  UPDATE public.login_challenges
  SET consumed_at = NOW(),
      telegram_id = p_telegram_id,
      username = p_username,
      first_name = p_first_name,
      last_name = p_last_name,
      photo_url = p_photo_url
  WHERE code_hash = p_code_hash;

  RETURN jsonb_build_object('status', 'claimed');
END;
$$;

REVOKE ALL ON FUNCTION public.claim_login_challenge(TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_login_challenge(TEXT, BIGINT, TEXT, TEXT, TEXT, TEXT) TO service_role;
