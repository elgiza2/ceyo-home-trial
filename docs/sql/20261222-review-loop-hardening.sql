-- Review-loop hardening (Dec 22, 2026). Apply in Supabase SQL editor
-- (service role) BEFORE distributing free subscription codes at scale.
-- Idempotent where practical; touches no existing balances.
--
-- APPLY: paste the whole file once in the Supabase SQL editor. It runs
-- in a single transaction, so a schema-drift failure rolls everything
-- back instead of half-applying. Safe to re-run. Then run the VERIFY
-- queries at the bottom and the authenticated-role checks listed there
-- before distributing codes. After applying live, record it as a
-- numbered migration via Lovable so repo and live schema agree.
--
-- 1) Developer API keys: the client could write plan='ultra', mint unlimited
--    keys, and edit revoked_at/last_used_at through PostgREST.
-- 2) Gift redemption: unlimited stacking, downgrade of a higher plan, and a
--    dead subscription status/profile left untouched (code burned, no access).
-- 3) check_api_rate_limit RPC definition was missing from the repo; create it
--    only if absent so the durable limiter is real and reviewable.
-- 5) profiles guard: direct client writes could set plan/trial/referred_by.
-- 6) subscriptions guard: no direct client writes at all.
-- 7) settle_payment_order: lower purchase downgraded a higher active plan.
-- 8) check_api_rate_limit_for: durable limiter for service-role API-key
--    callers (auth.uid() is NULL there, so §3's RPC cannot serve them).
-- 9) Onboarding atomicity/age gaps documented; age sanity bound only —
--    complete_onboarding is live-only and is not redefined blind.
-- 10) MFA at the database: restrictive RLS policies so an aal1 token on
--    an account with a verified factor cannot read/write user data via
--    PostgREST directly (API-route gates alone left that path open —
--    e.g. minting a ceyo_live_ key or reading gift codes with only a
--    stolen password).

BEGIN;

-- ── 1) ceyo_api_keys ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.ceyo_api_keys_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Plan is derived from the subscription at request time, never client-set.
  IF auth.role() IN ('authenticated','anon') THEN
    NEW.plan := 'free';
    IF TG_OP = 'INSERT' THEN
      NEW.revoked_at := NULL;
      NEW.last_used_at := NULL;
      IF (SELECT count(*) FROM public.ceyo_api_keys
          WHERE user_id = NEW.user_id AND revoked_at IS NULL) >= 10 THEN
        RAISE EXCEPTION 'API key limit reached (10 active keys)';
      END IF;
    ELSE
      NEW.last_used_at := OLD.last_used_at;
      -- Revocation is one-way for clients (no un-revoke past the key cap).
      IF OLD.revoked_at IS NOT NULL THEN NEW.revoked_at := OLD.revoked_at; END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ceyo_api_keys_guard ON public.ceyo_api_keys;
CREATE TRIGGER ceyo_api_keys_guard BEFORE INSERT OR UPDATE ON public.ceyo_api_keys
  FOR EACH ROW EXECUTE FUNCTION public.ceyo_api_keys_guard();
REVOKE UPDATE, DELETE ON public.ceyo_api_keys FROM authenticated;
GRANT UPDATE (revoked_at, name) ON public.ceyo_api_keys TO authenticated;
UPDATE public.ceyo_api_keys SET plan = 'free' WHERE plan IS DISTINCT FROM 'free';

-- ── 2) Gift redemption ──────────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS billing_private;
CREATE OR REPLACE FUNCTION billing_private.redeem_gift_card(p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, billing_private
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(trim(coalesce(p_code,'')), '\s+', '', 'g'));
  v_card public.gift_cards;
  v_sub public.subscriptions;
  v_end timestamptz;
  v_plan text;
  v_interval text;
  v_provider text;
  v_rank int;
  v_cur_rank int;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in to redeem a gift card'; END IF;
  IF v_code !~ '^CEYO-[A-Z0-9]{5}-[A-Z0-9]{5}$' THEN RAISE EXCEPTION 'Enter a valid gift-card code'; END IF;
  -- Serialize redemptions per account: without this, two concurrent
  -- redemptions both read count=2 and both pass the 3/30-day cap.
  PERFORM pg_advisory_xact_lock(hashtextextended('gift-redeem:' || v_uid::text, 0));
  -- Anti-hoarding: at most 3 redemptions per account per rolling 30 days.
  IF (SELECT count(*) FROM public.gift_cards
      WHERE redeemed_by = v_uid AND redeemed_at > now() - interval '30 days') >= 3 THEN
    RAISE EXCEPTION 'Redemption limit reached for this month';
  END IF;
  SELECT g.* INTO v_card FROM public.gift_cards g
    JOIN public.payment_orders o ON o.id = g.order_id
    WHERE g.code = v_code AND g.status = 'paid' AND o.status = 'paid'
    FOR UPDATE OF g;
  IF NOT FOUND THEN RAISE EXCEPTION 'This gift card is invalid, unpaid, or already redeemed'; END IF;
  -- A malformed card must fail before it is burned, never rank as 'plus'.
  IF coalesce(v_card.tier,'') NOT IN ('plus','pro','ultra') OR coalesce(v_card.interval,'') NOT IN ('monthly','yearly') THEN
    RAISE EXCEPTION 'This gift card is invalid';
  END IF;

  v_rank := CASE v_card.tier WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END;
  -- Lock the subscription row so two concurrent redemptions cannot both
  -- read the old plan and let the lower one land last.
  SELECT * INTO v_sub FROM public.subscriptions WHERE user_id = v_uid FOR UPDATE;
  v_cur_rank := CASE WHEN v_sub.current_period_end > now()
    THEN CASE lower(coalesce(v_sub.plan,'')) WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2
              WHEN 'plus' THEN 1 ELSE 0 END
    ELSE 0 END;
  -- Never downgrade plan, interval or provider: a lower gift extends time
  -- on the higher current plan and keeps its billing identity (a yearly
  -- telegram_stars/card row must not become monthly/'gift').
  -- Equal rank with a yearly current row also keeps interval/provider:
  -- a monthly Plus gift must not turn a yearly Plus row monthly/'gift'.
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

  -- Profile mirror only ever rises: a manual higher grant stays.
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
  RETURN jsonb_build_object('ok',true,'plan',v_plan,'interval',v_interval,'gift_interval',v_card.interval,'current_period_end',v_end);
END $$;
-- A freshly created function is PUBLIC-executable by default; redemption
-- is for signed-in users only (the app calls it as authenticated).
REVOKE ALL ON FUNCTION billing_private.redeem_gift_card(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION billing_private.redeem_gift_card(text) TO authenticated, service_role;
GRANT USAGE ON SCHEMA billing_private TO authenticated, service_role;

-- ── 3) Durable API rate limiter (only if missing) ───────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                 WHERE n.nspname = 'public' AND p.proname = 'check_api_rate_limit') THEN
    CREATE TABLE IF NOT EXISTS public.api_rate_limits (
      user_id uuid NOT NULL,
      endpoint text NOT NULL,
      window_start timestamptz NOT NULL,
      count int NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, endpoint, window_start)
    );
    ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
    EXECUTE $fn$
      CREATE FUNCTION public.check_api_rate_limit(_endpoint text, _request_limit int, _window_seconds int)
      RETURNS TABLE(allowed boolean, retry_after int)
      LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $body$
      DECLARE
        v_uid uuid := auth.uid();
        v_start timestamptz := to_timestamp(floor(extract(epoch FROM now()) / _window_seconds) * _window_seconds);
        v_count int;
      BEGIN
        IF v_uid IS NULL OR _endpoint IS NULL OR _request_limit IS NULL
           OR _window_seconds IS NULL OR _window_seconds < 1 OR _request_limit < 1 THEN
          RETURN QUERY SELECT false, 60; RETURN;
        END IF;
        INSERT INTO public.api_rate_limits(user_id, endpoint, window_start, count)
          VALUES (v_uid, _endpoint, v_start, 1)
        ON CONFLICT (user_id, endpoint, window_start)
          DO UPDATE SET count = public.api_rate_limits.count + 1
        RETURNING count INTO v_count;
        DELETE FROM public.api_rate_limits WHERE window_start < now() - interval '1 day';
        RETURN QUERY SELECT v_count <= _request_limit,
          GREATEST(0, ceil(extract(epoch FROM (v_start + make_interval(secs => _window_seconds) - now())))::int);
      END $body$;
    $fn$;
    REVOKE ALL ON FUNCTION public.check_api_rate_limit(text,int,int) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.check_api_rate_limit(text,int,int) TO authenticated, service_role;
  END IF;
END $$;

-- ── 4) Service-only functions/tables: never client-executable ──────────────
-- settle_payment_order activates subscriptions/gift cards by order id alone;
-- charge/record/credits take a user_id; read_*/next_provider_key return
-- secrets. If the manual revokes were never applied, any signed-in user
-- could settle an unpaid order, grant themselves credits, or read provider
-- keys. Revoke by NAME (every signature): the schema-completeness file only
-- revokes inside its create-if-absent branch, so a live function that
-- already exists with the default PUBLIC execute grant keeps it there.
DO $$
DECLARE fn record;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN (
      'settle_payment_order','charge_agent_usage','record_trial_tokens',
      'create_gift_card_order','create_kashier_promotional_order',
      'subscription_discount','start_pro_trial','start_card_trial',
      'claim_due_card_charges','finish_card_charge',
      'add_credits','grant_user_credits','deduct_credits',
      'charge_credits_once','refund_credits_once','has_paid_plan',
      'next_provider_key','get_image_provider_key','take_agentsky_key',
      'read_agentsky_api_key','store_agentsky_api_key',
      'read_telegram_bot_token','store_telegram_bot_token',
      'read_kashier_credentials','read_channel_credential',
      'store_channel_credential','read_runtime_credential',
      'store_runtime_credential','wallet_encryption_key','save_wallet_once'
    )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
  END LOOP;
  IF to_regclass('public.provider_api_keys') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.provider_api_keys FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT ALL ON public.provider_api_keys TO service_role';
  END IF;
  -- Dodo webhook idempotency is check-then-insert on polar_event_id; a
  -- unique index makes concurrent replays lose instead of double-granting.
  -- Guarded: column may not exist in every schema, and pre-existing
  -- duplicate rows must not roll back the whole hardening transaction.
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='payment_events'
               AND column_name='polar_event_id') THEN
    BEGIN
      EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS payment_events_polar_event_id_key '
           || 'ON public.payment_events(polar_event_id) WHERE polar_event_id IS NOT NULL';
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'SKIPPED payment_events unique index (dedupe first): %', SQLERRM;
    END;
  END IF;
END $$;

-- ── 5) profiles guard ───────────────────────────────────────────────────────
-- Direct client writes (PostgREST as authenticated/anon) must not mint a
-- plan/trial or rewrite referral attribution: usage reads profiles.plan /
-- trial_ends_at dynamically, so update profiles set plan='ultra' was a
-- self-serve upgrade wherever RLS allowed updating the own row.
-- current_user distinguishes the paths, so the guard is SECURITY INVOKER
-- (a DEFINER guard would see current_user = its owner and pass everyone):
-- direct PostgREST runs as authenticated/anon; writes inside SECURITY
-- DEFINER RPCs run as their owner and the service role as service_role —
-- both pass. complete_onboarding is
-- invoker-rights, so it runs as authenticated and stays within these rules
-- (it sets name/avatar/age/bot, never plan/trial/referred_by).
-- plan/trial_ends_at exist only in some schemas: the guard body is built
-- from the columns actually present at apply time.
DO $$
DECLARE
  has_plan boolean := EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profiles' AND column_name='plan');
  has_trial boolean := EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profiles' AND column_name='trial_ends_at');
  has_age boolean := EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profiles' AND column_name='age');
  has_referred boolean := EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='profiles' AND column_name='referred_by');
  body text := '';
BEGIN
  IF has_age THEN
    body := body || ' IF NEW.age IS NOT NULL AND (NEW.age < 0 OR NEW.age > 120) THEN'
      || ' RAISE EXCEPTION ''Invalid age''; END IF;';
  END IF;
  body := body || ' IF TG_OP = ''INSERT'' THEN';
  IF has_plan THEN body := body || ' NEW.plan := ''free'';'; END IF;
  IF has_trial THEN body := body || ' NEW.trial_ends_at := NULL;'; END IF;
  IF has_referred THEN body := body || ' NEW.referred_by := NULL;'; END IF;
  body := body || ' ELSE';
  IF has_plan THEN body := body || ' NEW.plan := OLD.plan;'; END IF;
  IF has_trial THEN body := body || ' NEW.trial_ends_at := OLD.trial_ends_at;'; END IF;
  IF has_referred THEN body := body || ' NEW.referred_by := OLD.referred_by;'; END IF;
  body := body || ' END IF;';
  EXECUTE format($fn$
    CREATE OR REPLACE FUNCTION public.profiles_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $body$
    BEGIN
      IF current_user IN ('authenticated','anon') THEN %s END IF;
      RETURN NEW;
    END $body$;
  $fn$, body);
END $$;
DROP TRIGGER IF EXISTS profiles_guard ON public.profiles;
CREATE TRIGGER profiles_guard BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_guard();

-- ── 6) subscriptions guard ──────────────────────────────────────────────────
-- No legitimate client write exists (settle/gift are SECURITY DEFINER,
-- Stars/trial/cross-entitlement use the service role). Block direct
-- insert/update/delete so a permissive RLS policy can never become a
-- self-serve subscription.
-- SECURITY INVOKER on purpose: current_user must be the executing role
-- (authenticated for direct PostgREST, owner inside DEFINER billing RPCs,
-- service_role for server writes), not this function's owner.
CREATE OR REPLACE FUNCTION public.subscriptions_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated','anon') THEN
    RAISE EXCEPTION 'Subscriptions are managed by billing only';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS subscriptions_guard ON public.subscriptions;
CREATE TRIGGER subscriptions_guard BEFORE INSERT OR UPDATE OR DELETE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.subscriptions_guard();
REVOKE INSERT, UPDATE, DELETE ON public.subscriptions FROM authenticated, anon;

-- ── 7) settle_payment_order: never downgrade ────────────────────────────────
-- Supersedes docs/sql/20261219-premium-free-limit-fix.sql's version (same
-- pending/failed + gift + profile/status behaviour) and adds: a lower
-- purchase over a higher active plan extends time on the higher plan and
-- keeps its interval/provider; malformed tier/interval fails before the
-- order is marked paid; the subscription row is locked against races.
CREATE OR REPLACE FUNCTION public.settle_payment_order(p_order text, p_ref text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.payment_orders%ROWTYPE;
  v_sub public.subscriptions;
  v_plan text; v_interval text; v_provider text;
  v_rank int; v_cur_rank int;
BEGIN
  SELECT * INTO o FROM public.payment_orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND OR o.status NOT IN ('pending','failed') THEN RETURN false; END IF;
  IF o.purpose = 'gift' THEN
    UPDATE public.payment_orders SET status='paid', provider_ref=p_ref WHERE id=o.id;
    UPDATE public.gift_cards SET status='paid' WHERE order_id=o.id AND status='pending';
    IF NOT FOUND THEN RAISE EXCEPTION 'Gift card could not be activated'; END IF;
    RETURN true;
  END IF;
  IF coalesce(o.tier,'') NOT IN ('plus','pro','ultra') OR coalesce(o.interval,'') NOT IN ('monthly','yearly') THEN
    RAISE EXCEPTION 'Invalid payment order plan';
  END IF;
  UPDATE public.payment_orders SET status='paid', provider_ref=p_ref WHERE id=o.id;

  v_rank := CASE o.tier WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END;
  SELECT * INTO v_sub FROM public.subscriptions WHERE user_id = o.user_id FOR UPDATE;
  v_cur_rank := CASE WHEN v_sub.current_period_end > now()
    THEN CASE lower(coalesce(v_sub.plan,'')) WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2
              WHEN 'plus' THEN 1 ELSE 0 END
    ELSE 0 END;
  IF v_cur_rank > v_rank OR (v_cur_rank = v_rank AND v_sub.interval = 'yearly' AND o.interval = 'monthly') THEN
    v_plan := v_sub.plan; v_interval := v_sub.interval; v_provider := v_sub.provider;
  ELSE
    v_plan := o.tier; v_interval := o.interval; v_provider := o.provider;
  END IF;

  INSERT INTO public.subscriptions(user_id,plan,interval,provider,current_period_end,last_order_id)
    VALUES(o.user_id,v_plan,v_interval,v_provider,now()+CASE WHEN o.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END,o.id)
  ON CONFLICT(user_id) DO UPDATE SET plan=v_plan,interval=v_interval,provider=v_provider,last_order_id=EXCLUDED.last_order_id,
    current_period_end=GREATEST(now(),subscriptions.current_period_end)+CASE WHEN o.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='profiles' AND column_name='plan') THEN
    EXECUTE $q$UPDATE public.profiles SET plan = $1 WHERE id = $2
      AND (CASE lower(coalesce(plan,'')) WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2
                WHEN 'plus' THEN 1 ELSE 0 END)
          < (CASE $1 WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END)$q$
      USING v_plan, o.user_id;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='subscriptions' AND column_name='status') THEN
    EXECUTE 'UPDATE public.subscriptions SET status=''active'' WHERE user_id=$1' USING o.user_id;
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.settle_payment_order(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_payment_order(text,text) TO service_role;

-- ── 8) Durable rate limiter for API-key (service-role) callers ──────────────
-- check_api_rate_limit (§3) keys on auth.uid(), which is NULL for the
-- Developer gateway's service-role + ceyo_live_ key calls. This variant
-- takes the user explicitly and is executable by service_role only, so a
-- client cannot burn another account's window. The gateway falls back to
-- an in-memory bucket (warned) only while this function is missing.
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  user_id uuid NOT NULL,
  endpoint text NOT NULL,
  window_start timestamptz NOT NULL,
  count int NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, endpoint, window_start)
);
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.api_rate_limits TO service_role;
CREATE INDEX IF NOT EXISTS api_rate_limits_window_idx
  ON public.api_rate_limits(window_start);
CREATE OR REPLACE FUNCTION public.check_api_rate_limit_for(
  p_user uuid, p_endpoint text, p_limit int, p_window_seconds int)
RETURNS TABLE(allowed boolean, retry_after int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_start timestamptz;
  v_count int;
BEGIN
  IF p_user IS NULL OR p_endpoint IS NULL OR length(p_endpoint) > 80
     OR p_limit IS NULL OR p_limit < 1 OR p_limit > 10000
     OR p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400 THEN
    RETURN QUERY SELECT false, 60; RETURN;
  END IF;
  v_start := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
  INSERT INTO public.api_rate_limits(user_id, endpoint, window_start, count)
    VALUES (p_user, p_endpoint, v_start, 1)
  ON CONFLICT (user_id, endpoint, window_start)
    DO UPDATE SET count = public.api_rate_limits.count + 1
  RETURNING count INTO v_count;
  DELETE FROM public.api_rate_limits WHERE window_start < now() - interval '1 day';
  RETURN QUERY SELECT v_count <= p_limit,
    GREATEST(0, ceil(extract(epoch FROM (v_start + make_interval(secs => p_window_seconds) - now())))::int);
END $$;
REVOKE ALL ON FUNCTION public.check_api_rate_limit_for(uuid,text,int,int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_api_rate_limit_for(uuid,text,int,int) TO service_role;

-- ── 9) Onboarding atomicity / age: documented, not silently assumed ────────
-- complete_onboarding's definition is NOT in this repo (live-only RPC;
-- signature known from generated types: p_name,p_avatar,p_age,p_type,
-- p_bot_name,p_description,p_instructions,p_look). It is therefore NOT
-- redefined here — replacing it blind would break primary-bot creation.
-- Confirmed gaps that need the RPC + UI changed together (UI owned by
-- another pass; do not half-fix):
--   1. The page hardcodes p_age=22, so profiles.age is fabricated for
--      every new account. Collect a real age (or pass NULL if the RPC
--      accepts it) — until then age must not drive eligibility/safety.
--   2. Username + group_invites are written in separate client calls
--      AFTER the RPC already set onboarding_completed: a failure there
--      leaves a "completed" account with no username, and the gate sends
--      it home instead of back to setup. Fix: extend complete_onboarding
--      with p_username/p_group_invites applied in the same transaction
--      (profile row lock already exists), then drop the follow-up writes.
-- What is safe to enforce now: an age sanity bound for every writer.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='profiles' AND column_name='age')
     AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='profiles_age_sane') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_age_sane CHECK (age IS NULL OR (age >= 0 AND age <= 120)) NOT VALID;
  END IF;
END $$;
-- After checking for out-of-range rows, validate:
--   ALTER TABLE public.profiles VALIDATE CONSTRAINT profiles_age_sane;

-- ── 10) MFA satisfied at the database (restrictive RLS) ─────────────────────
-- The app/Edge MFA gates only cover server routes. Direct PostgREST with
-- an aal1 token (stolen password, challenge skipped) still passed the
-- owner-scoped policies: read gift codes, mint ceyo_live_ keys, read
-- vault/chat data. A RESTRICTIVE policy ANDs with the permissive owner
-- policies, so aal1 + verified factor gets nothing, while no-factor
-- accounts (aal1 is their only level) and aal2 sessions pass unchanged.
-- Service role bypasses RLS; SECURITY DEFINER billing RPCs run as their
-- owner and are unaffected. Invoker RPCs (complete_onboarding) correctly
-- wait until the challenge is passed.
-- VERIFY LIVE before relying on this: as an MFA user with an aal1 token,
-- select on profiles/ceyo_api_keys must return zero rows and key insert
-- must fail; the same with aal2 must work; a no-MFA user must be
-- unaffected. If auth.mfa_factors is absent the section is a no-op.
DO $$
DECLARE t text;
BEGIN
  IF to_regclass('auth.mfa_factors') IS NULL THEN
    RAISE NOTICE 'auth.mfa_factors absent; MFA RLS section skipped';
    RETURN;
  END IF;
  EXECUTE $fn$
    CREATE OR REPLACE FUNCTION public.mfa_satisfied() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $body$
      SELECT coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
          OR NOT EXISTS (SELECT 1 FROM auth.mfa_factors f
                         WHERE f.user_id = auth.uid() AND f.status = 'verified')
    $body$;
  $fn$;
  EXECUTE 'REVOKE ALL ON FUNCTION public.mfa_satisfied() FROM PUBLIC, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.mfa_satisfied() TO authenticated, service_role';
  FOREACH t IN ARRAY ARRAY[
    'profiles','subscriptions','payment_orders','gift_cards',
    'ceyo_api_keys','ceyo_api_usage','ceyo_api_jobs','vault_items',
    'bots','conversations','messages','agent_documents','agent_memories',
    'agent_routines','people_threads','people_thread_members','people_messages'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS mfa_satisfied_gate ON public.%I', t);
      EXECUTE format(
        'CREATE POLICY mfa_satisfied_gate ON public.%I AS RESTRICTIVE '
        || 'FOR ALL TO authenticated '
        || 'USING (public.mfa_satisfied()) WITH CHECK (public.mfa_satisfied())', t);
    END IF;
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
-- VERIFY (read-only, run after COMMIT):
--   select proname, pg_get_function_identity_arguments(oid) as args,
--          prosecdef as security_definer
--     from pg_proc where proname in
--     ('check_api_rate_limit','check_api_rate_limit_for','redeem_gift_card',
--      'settle_payment_order','profiles_guard','subscriptions_guard',
--      'ceyo_api_keys_guard');
--   -- profiles_guard/subscriptions_guard MUST show security_definer=false
--   -- (invoker, or current_user is the owner and the guard never fires);
--   -- check_api_rate_limit args must be (_endpoint text, _request_limit
--   -- integer, _window_seconds integer) or the gateway RPC call fails.
--   select grantee, privilege_type from information_schema.routine_privileges
--     where routine_name in ('settle_payment_order','check_api_rate_limit_for')
--       and grantee in ('anon','authenticated');  -- expect zero rows
--   select tgname from pg_trigger where tgname in
--     ('ceyo_api_keys_guard','profiles_guard','subscriptions_guard');
--   -- as authenticated: update ceyo_api_keys set plan='ultra' -> plan stays 'free'
--   -- as authenticated: update profiles set plan='ultra' -> plan unchanged;
--   --   insert/update/delete on subscriptions -> 'managed by billing only'
--   -- settle a plus order over an active ultra row -> plan/interval/provider
--   --   stay ultra's, current_period_end extends by one month
-- ROLLBACK: drop trigger ceyo_api_keys_guard; grant update,delete on
--   public.ceyo_api_keys to authenticated; restore redeem_gift_card from
--   supabase/migrations/20261130004705_*.sql; drop triggers profiles_guard /
--   subscriptions_guard; restore settle_payment_order from
--   docs/sql/20261219-premium-free-limit-fix.sql; drop function
--   public.check_api_rate_limit_for(uuid,text,int,int);
--   drop policy mfa_satisfied_gate on each §10 table (and
--   public.mfa_satisfied()) to undo the database MFA gate.
