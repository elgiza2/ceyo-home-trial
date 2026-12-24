-- Part C audit Dec 24, 2026 — AppSumo/gift redemption hardening.
-- STATUS: NOT APPLIED LIVE. Operator applies in Supabase (schema is
-- Lovable-managed; do not add to supabase/migrations by hand), in a
-- test project first. Apply this file INSTEAD OF / AFTER
-- docs/sql/20261224-appsumo-redeem-no-downgrade.sql and
-- docs/sql/20261222-review-loop-hardening.sql §2: it is a superset of
-- both (no-downgrade + anti-hoarding + profile mirror) plus:
--   1) expiry / revocation: gift_cards.expires_at / revoked_at and a
--      'revoked' status — before this there was NO way to expire or
--      revoke a leaked AppSumo code.
--   2) failed-attempt rate limiting: 10 failed attempts/hour/account
--      and 20/hour/code (code stored as sha256). Before this, failed
--      attempts were unlimited (only successful redemptions were
--      capped at 3/30 days).
--   3) already-redeemed-by-the-same-account gets its own message;
--      redeemed-by-someone-else stays indistinguishable from invalid.
-- CONTRACT CHANGE: failures return {ok:false,error:...} instead of
-- raising, because a raised exception rolls back the attempt record
-- the rate limiter counts. Publish the matching client
-- (src/lib/payments/giftCards.ts redeemGiftCard) with this SQL;
-- older clients would show an undefined plan on failure (no grant).
-- Single-use atomicity is unchanged: SELECT ... FOR UPDATE on the
-- gift_cards row inside one transaction; a concurrent second redeem
-- blocks, then sees status<>'paid' and fails. code is UNIQUE.

BEGIN;

ALTER TABLE public.gift_cards ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.gift_cards ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
ALTER TABLE public.gift_cards DROP CONSTRAINT IF EXISTS gift_cards_status_check;
ALTER TABLE public.gift_cards ADD CONSTRAINT gift_cards_status_check
  CHECK (status IN ('pending', 'paid', 'redeemed', 'revoked'));

CREATE TABLE IF NOT EXISTS billing_private.gift_redeem_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  succeeded boolean NOT NULL DEFAULT false,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gift_redeem_attempts_user_idx
  ON billing_private.gift_redeem_attempts (user_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS gift_redeem_attempts_code_idx
  ON billing_private.gift_redeem_attempts (code_hash, attempted_at DESC);
REVOKE ALL ON billing_private.gift_redeem_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION billing_private.redeem_gift_card(p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, billing_private
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(trim(coalesce(p_code,'')), '\s+', '', 'g'));
  v_hash text := encode(sha256(convert_to(v_code, 'UTF8')), 'hex');
  v_card public.gift_cards;
  v_order_status text;
  v_sub public.subscriptions;
  v_end timestamptz;
  v_plan text;
  v_interval text;
  v_provider text;
  v_rank int;
  v_cur_rank int;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Sign in to redeem a gift card');
  END IF;
  IF v_code !~ '^CEYO-[A-Z0-9]{5}-[A-Z0-9]{5}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Enter a valid gift-card code');
  END IF;
  -- Serialize redemptions per account (anti-hoarding cap race) and
  -- per code (rate-limit counting race).
  PERFORM pg_advisory_xact_lock(hashtextextended('gift-redeem:' || v_uid::text, 0));
  PERFORM pg_advisory_xact_lock(hashtextextended('gift-redeem-code:' || v_hash, 0));
  -- Brute-force throttle on FAILED attempts.
  IF (SELECT count(*) FROM billing_private.gift_redeem_attempts
      WHERE user_id = v_uid AND NOT succeeded
        AND attempted_at > now() - interval '1 hour') >= 10
     OR (SELECT count(*) FROM billing_private.gift_redeem_attempts
      WHERE code_hash = v_hash AND NOT succeeded
        AND attempted_at > now() - interval '1 hour') >= 20 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Too many redemption attempts. Wait a few minutes and try again.');
  END IF;
  -- Anti-hoarding: at most 3 successful redemptions per account per
  -- rolling 30 days (from 20261222 hardening). NOTE for AppSumo
  -- stacking deals: this caps stacking at 3 codes/month — owner to
  -- confirm that matches the deal terms.
  IF (SELECT count(*) FROM public.gift_cards
      WHERE redeemed_by = v_uid AND redeemed_at > now() - interval '30 days') >= 3 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Redemption limit reached for this month');
  END IF;

  SELECT g.*, o.status INTO v_card, v_order_status
    FROM public.gift_cards g
    LEFT JOIN public.payment_orders o ON o.id = g.order_id
    WHERE g.code = v_code
    FOR UPDATE OF g;
  IF NOT FOUND OR v_card.status = 'pending' OR coalesce(v_order_status,'') <> 'paid' THEN
    INSERT INTO billing_private.gift_redeem_attempts(user_id, code_hash) VALUES (v_uid, v_hash);
    RETURN jsonb_build_object('ok', false, 'error', 'This gift card is invalid, unpaid, or already redeemed');
  END IF;
  IF v_card.status = 'redeemed' THEN
    INSERT INTO billing_private.gift_redeem_attempts(user_id, code_hash) VALUES (v_uid, v_hash);
    IF v_card.redeemed_by = v_uid THEN
      RETURN jsonb_build_object('ok', false, 'error', 'This code was already redeemed by this account');
    END IF;
    RETURN jsonb_build_object('ok', false, 'error', 'This gift card is invalid, unpaid, or already redeemed');
  END IF;
  IF v_card.status = 'revoked' OR v_card.revoked_at IS NOT NULL
     OR (v_card.expires_at IS NOT NULL AND v_card.expires_at <= now()) THEN
    INSERT INTO billing_private.gift_redeem_attempts(user_id, code_hash) VALUES (v_uid, v_hash);
    RETURN jsonb_build_object('ok', false, 'error', 'This code has expired or was revoked');
  END IF;
  -- A malformed card must fail before it is burned, never rank as 'plus'.
  IF coalesce(v_card.tier,'') NOT IN ('plus','pro','ultra')
     OR coalesce(v_card.interval,'') NOT IN ('monthly','yearly') THEN
    INSERT INTO billing_private.gift_redeem_attempts(user_id, code_hash) VALUES (v_uid, v_hash);
    RETURN jsonb_build_object('ok', false, 'error', 'This gift card is invalid, unpaid, or already redeemed');
  END IF;

  v_rank := CASE v_card.tier WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END;
  SELECT * INTO v_sub FROM public.subscriptions WHERE user_id = v_uid FOR UPDATE;
  v_cur_rank := CASE WHEN v_sub.current_period_end > now()
    THEN CASE lower(coalesce(v_sub.plan,'')) WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2
              WHEN 'plus' THEN 1 ELSE 0 END
    ELSE 0 END;
  -- Conflict with an existing paid subscription: never downgrade plan,
  -- interval or provider; a lower/equal gift extends time on the
  -- current plan (equal-rank yearly keeps interval/provider too).
  IF v_cur_rank > v_rank OR (v_cur_rank = v_rank AND v_sub.interval = 'yearly') THEN
    v_plan := v_sub.plan; v_interval := v_sub.interval; v_provider := v_sub.provider;
  ELSE
    v_plan := v_card.tier; v_interval := v_card.interval; v_provider := 'gift';
  END IF;

  INSERT INTO public.subscriptions(user_id,plan,interval,provider,current_period_end,last_order_id)
    VALUES(v_uid,v_plan,v_interval,v_provider,now() + CASE WHEN v_card.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END,v_card.order_id)
  ON CONFLICT(user_id) DO UPDATE SET
    plan=v_plan, interval=v_interval, provider=v_provider, last_order_id=EXCLUDED.last_order_id,
    current_period_end=GREATEST(now(),public.subscriptions.current_period_end) + CASE WHEN v_card.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END
  RETURNING current_period_end INTO v_end;

  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='profiles' AND column_name='plan') THEN
    EXECUTE $q$UPDATE public.profiles SET plan = $1 WHERE id = $2
      AND (CASE lower(coalesce(plan,'')) WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2
                WHEN 'plus' THEN 1 ELSE 0 END)
          < (CASE $1 WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END)$q$
      USING v_plan, v_uid;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='subscriptions' AND column_name='status') THEN
    EXECUTE 'UPDATE public.subscriptions SET status=''active'' WHERE user_id=$1' USING v_uid;
  END IF;

  UPDATE public.gift_cards SET status='redeemed', redeemed_by=v_uid, redeemed_at=now()
    WHERE id=v_card.id AND status='paid';
  IF NOT FOUND THEN
    -- Lost a race despite the row lock (defense in depth): the whole
    -- transaction, including the subscription grant above, must not
    -- commit. Raising here rolls everything back.
    RAISE EXCEPTION 'This gift card is invalid, unpaid, or already redeemed';
  END IF;
  INSERT INTO billing_private.gift_redeem_attempts(user_id, code_hash, succeeded)
    VALUES (v_uid, v_hash, true);
  RETURN jsonb_build_object('ok',true,'plan',v_plan,'interval',v_interval,'gift_interval',v_card.interval,'current_period_end',v_end);
END $$;
REVOKE ALL ON FUNCTION billing_private.redeem_gift_card(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION billing_private.redeem_gift_card(text) TO authenticated, service_role;
GRANT USAGE ON SCHEMA billing_private TO authenticated, service_role;

COMMIT;

-- VERIFY (test project / test accounts only, never production codes):
-- 1) Same code, two sessions concurrently -> exactly one ok:true,
--    the other invalid/already-redeemed; one subscription extension.
-- 2) Wrong code x11 within an hour -> 11th returns rate-limit error.
-- 3) Code with expires_at in the past / status='revoked' -> expired
--    or revoked error, status unchanged.
-- 4) Redeem own code again -> 'already redeemed by this account'.
-- 5) Active Ultra + Plus code -> stays ultra, period extends.
-- 6) pg_get_functiondef('billing_private.redeem_gift_card(text)'::regprocedure)
--    matches this file before any code distribution.
-- ROLLBACK: re-apply the previous redeem_gift_card body and drop
-- billing_private.gift_redeem_attempts; expires_at/revoked_at columns
-- are additive and may stay.
