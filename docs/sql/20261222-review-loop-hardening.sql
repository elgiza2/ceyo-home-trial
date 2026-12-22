-- Review-loop hardening (Dec 22, 2026). Apply in Supabase SQL editor
-- (service role) BEFORE distributing free subscription codes at scale.
-- Idempotent where practical; touches no existing balances.
--
-- 1) Developer API keys: the client could write plan='ultra', mint unlimited
--    keys, and edit revoked_at/last_used_at through PostgREST.
-- 2) Gift redemption: unlimited stacking, downgrade of a higher plan, and a
--    dead subscription status/profile left untouched (code burned, no access).
-- 3) check_api_rate_limit RPC definition was missing from the repo; create it
--    only if absent so the durable limiter is real and reviewable.

-- ── 1) ceyo_api_keys ────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.ceyo_api_keys_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Plan is derived from the subscription at request time, never client-set.
  IF auth.role() = 'authenticated' THEN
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
CREATE OR REPLACE FUNCTION billing_private.redeem_gift_card(p_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, billing_private
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(trim(coalesce(p_code,'')), '\s+', '', 'g'));
  v_card public.gift_cards;
  v_end timestamptz;
  v_plan text;
  v_rank int;
  v_cur_rank int;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in to redeem a gift card'; END IF;
  IF v_code !~ '^CEYO-[A-Z0-9]{5}-[A-Z0-9]{5}$' THEN RAISE EXCEPTION 'Enter a valid gift-card code'; END IF;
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

  v_rank := CASE v_card.tier WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2 ELSE 1 END;
  SELECT CASE lower(coalesce(plan,'')) WHEN 'ultra' THEN 3 WHEN 'pro' THEN 2
              WHEN 'plus' THEN 1 ELSE 0 END
    INTO v_cur_rank FROM public.subscriptions
   WHERE user_id = v_uid AND current_period_end > now();
  v_cur_rank := coalesce(v_cur_rank, 0);
  -- Never downgrade: a lower gift extends time on the higher current plan.
  v_plan := CASE WHEN v_cur_rank > v_rank
                 THEN (SELECT plan FROM public.subscriptions WHERE user_id = v_uid)
                 ELSE v_card.tier END;

  INSERT INTO public.subscriptions(user_id,plan,interval,provider,current_period_end,last_order_id)
    VALUES(v_uid,v_plan,v_card.interval,'gift',now() + CASE WHEN v_card.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END,v_card.order_id)
  ON CONFLICT(user_id) DO UPDATE SET
    plan=v_plan, interval=EXCLUDED.interval, provider='gift', last_order_id=EXCLUDED.last_order_id,
    current_period_end=GREATEST(now(),public.subscriptions.current_period_end) + CASE WHEN EXCLUDED.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END
  RETURNING current_period_end INTO v_end;

  BEGIN
    UPDATE public.profiles SET plan = v_plan WHERE id = v_uid;
  EXCEPTION WHEN undefined_column THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='subscriptions' AND column_name='status') THEN
    EXECUTE 'UPDATE public.subscriptions SET status=''active'' WHERE user_id=$1' USING v_uid;
  END IF;

  UPDATE public.gift_cards SET status='redeemed', redeemed_by=v_uid, redeemed_at=now()
    WHERE id=v_card.id AND status='paid';
  RETURN jsonb_build_object('ok',true,'plan',v_plan,'interval',v_card.interval,'current_period_end',v_end);
END $$;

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
        IF v_uid IS NULL THEN RETURN QUERY SELECT false, _window_seconds; RETURN; END IF;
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
-- charge/record take a user_id. If the manual revokes were never applied,
-- any signed-in user could settle an unpaid order or drain another account.
DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.settle_payment_order(text,text)',
    'public.charge_agent_usage(uuid,text)',
    'public.record_trial_tokens(uuid,integer)',
    'public.create_gift_card_order(uuid,text,text,text,text,numeric,text,numeric,text,text)'
  ] LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
    END IF;
  END LOOP;
  IF to_regclass('public.provider_api_keys') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON public.provider_api_keys FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT ALL ON public.provider_api_keys TO service_role';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
-- VERIFY:
--   select proname from pg_proc where proname in ('check_api_rate_limit','redeem_gift_card');
--   select tgname from pg_trigger where tgname='ceyo_api_keys_guard';
--   -- as authenticated: update ceyo_api_keys set plan='ultra' -> plan stays 'free'
-- ROLLBACK: drop trigger ceyo_api_keys_guard; grant update,delete on
--   public.ceyo_api_keys to authenticated; restore redeem_gift_card from
--   supabase/migrations/20261130004705_*.sql.
