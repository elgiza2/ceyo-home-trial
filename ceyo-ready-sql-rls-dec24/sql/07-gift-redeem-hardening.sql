-- =====================================================================
-- STEP 07 — Gift/AppSumo redemption hardening. Idempotent. Superset of
-- the no-downgrade + anti-hoarding versions: expiry/revocation, failed-
-- attempt rate limit (10/hr/account, 20/hr/code), no plan/interval/
-- provider downgrade. CONTRACT: failures return {ok:false,error:...}
-- instead of raising; publish the matching client with this SQL.
-- Fixes vs old sql-ordered 05: creates billing_private schema if absent
-- (old file failed outright on a fresh project); re-asserts the public
-- redeem_gift_card wrapper the client actually calls (old file only
-- replaced the billing_private body, so a missing/stale wrapper would
-- silently keep the old behaviour); fixes SELECT g.*,o.status INTO
-- composite,scalar (ambiguous assignment) into two explicit selects;
-- STOPs clearly if live gift statuses fall outside the new check;
-- attempts table revoked from PUBLIC and granted to service_role.
-- STOP before this step if 00-V10 dup_gift_code > 0 or gift_status_values
-- contains anything outside pending,paid,redeemed,revoked.
-- =====================================================================
begin;

do $$ begin
  if exists (select 1 from public.gift_cards
             where status not in ('pending','paid','redeemed','revoked')) then
    raise exception 'STOP step 07: gift_cards has statuses outside pending/paid/redeemed/revoked (see 00-V10); decide their mapping first';
  end if;
end $$;

create schema if not exists billing_private;
revoke all on schema billing_private from public, anon;
grant usage on schema billing_private to authenticated, service_role;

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

  SELECT g INTO v_card FROM public.gift_cards g
    WHERE g.code = v_code
    FOR UPDATE;
  IF v_card.id IS NOT NULL THEN
    SELECT o.status INTO v_order_status FROM public.payment_orders o
      WHERE o.id = v_card.order_id;
  END IF;
  IF v_card.id IS NULL OR v_card.status = 'pending' OR coalesce(v_order_status,'') <> 'paid' THEN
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

-- public wrapper: the exact RPC the client calls (giftCards.ts).
create or replace function public.redeem_gift_card(p_code text) returns jsonb
language sql security definer set search_path = public, billing_private
as $$ select billing_private.redeem_gift_card(p_code) $$;
revoke all on function public.redeem_gift_card(text) from public, anon;
grant execute on function public.redeem_gift_card(text)
  to authenticated, service_role;
revoke all on billing_private.gift_redeem_attempts from public, anon, authenticated;
grant all on billing_private.gift_redeem_attempts to service_role;

commit;
notify pgrst, 'reload schema';

-- VERIFY (save as 07-verify): expect 3 rows.
select 'attempts_table' as item, to_regclass('billing_private.gift_redeem_attempts')::text as detail
union all
select 'public_wrapper', to_regprocedure('public.redeem_gift_card(text)')::text
union all
select 'private_body', to_regprocedure('billing_private.redeem_gift_card(text)')::text;

-- ROLLBACK: re-apply the previous billing_private.redeem_gift_card body;
-- expires_at/revoked_at/attempts are additive and may stay. Behavioural
-- verify with TEST codes only (README A/B section), never production codes.
-- Owner decision: anti-hoarding caps stacking at 3 codes/30 days; confirm
-- that matches the AppSumo deal terms before distributing codes.
