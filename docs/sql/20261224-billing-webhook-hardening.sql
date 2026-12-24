-- 2026-12-24 — Billing Part B hardening (webhooks / activation / renewal).
-- STATUS: NOT APPLIED LIVE. Operator applies via Lovable/Supabase after
-- review (schema is Lovable-managed; do not add to supabase/migrations).
-- Test-mode audit only: no prices or limit values change here.
-- Approved prices stay: intro $1/$2/$6 then $20/$60/$120, yearly
-- 199/599/999; Egypt 350/1050/2100 EGP, yearly 3500/10500/21000.
--
-- Contents:
--  1) subscriptions.cancel_at_period_end / cancelled_at (live error
--     42703: code in /api/billing + settings already reads/writes these;
--     same DDL as docs/sql/20261222-attribution-and-cancel.sql, repeated
--     idempotently so this file is self-contained).
--  2) Unique index on payment_events(polar_event_id): the Dodo webhook
--     claim-first idempotency needs it to stop concurrent duplicates.
--     DEDUPE FIRST if duplicates exist (query in VERIFY), or index
--     creation fails.
--  3) settle_payment_order: lower-tier purchase no longer extends a
--     higher active plan (supersedes the 20261222 hardening version).
--  4) create_kashier_ladder_order: fresh pending-order reuse at full
--     price too, not only ladder-discounted orders (double-click /
--     refresh minted a second payable order). Supersedes the
--     20261223 intro-ladder version; requires subscription_intro_step
--     and payment_orders.billing_country from that file.
--
-- NOT in this file (already written elsewhere, verify applied live):
--  profiles_guard / subscriptions_guard (20261222-review-loop-hardening)
--  — without them a signed-in client may write profiles.plan /
--  subscriptions directly and entitlement code honours profiles.plan.

-- 1) Cancel-at-period-end columns + clear-on-extend trigger ----------
alter table public.subscriptions
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists cancelled_at timestamptz;

create or replace function public.subscriptions_clear_cancel_on_extend()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.cancel_at_period_end
     and new.current_period_end is not null
     and (old.current_period_end is null
          or new.current_period_end > old.current_period_end) then
    new.cancel_at_period_end := false;
    new.cancelled_at := null;
  end if;
  return new;
end $$;
drop trigger if exists subscriptions_clear_cancel_on_extend on public.subscriptions;
create trigger subscriptions_clear_cancel_on_extend
  before update on public.subscriptions
  for each row execute function public.subscriptions_clear_cancel_on_extend();

-- 2) Webhook idempotency claim ---------------------------------------
create unique index if not exists payment_events_polar_event_id_uniq
  on public.payment_events (polar_event_id)
  where polar_event_id is not null;

-- 3) settle_payment_order (lower tier must not extend higher plan) ---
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

  -- Part B fix: a LOWER-tier purchase over a higher active plan must not
  -- extend the higher plan's period (a $1 intro Plus month was extending
  -- Ultra by a month). The order is paid and recorded; the higher period
  -- is untouched. Same/higher tier (and same-tier monthly over yearly)
  -- extends as before. Product decision still needed: queue the lower
  -- period after the higher one ends, or refund — never silent extension.
  IF v_cur_rank > v_rank THEN
    UPDATE public.subscriptions SET last_order_id=o.id WHERE user_id=o.user_id;
  ELSE
    INSERT INTO public.subscriptions(user_id,plan,interval,provider,current_period_end,last_order_id)
      VALUES(o.user_id,v_plan,v_interval,v_provider,now()+CASE WHEN o.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END,o.id)
    ON CONFLICT(user_id) DO UPDATE SET plan=v_plan,interval=v_interval,provider=v_provider,last_order_id=EXCLUDED.last_order_id,
      current_period_end=GREATEST(now(),subscriptions.current_period_end)+CASE WHEN o.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END;
  END IF;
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

-- 4) create_kashier_ladder_order (pending reuse at any price) --------
CREATE OR REPLACE FUNCTION public.create_kashier_ladder_order(
  p_user uuid, p_order text, p_tier text, p_interval text,
  p_full_usd numeric, p_full_egp numeric,
  p_step1_egp numeric, p_step2_egp numeric, p_step3_egp numeric,
  p_method text, p_country text)
RETURNS public.payment_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE step integer; step_usd numeric; step_egp numeric;
        existing public.payment_orders; result public.payment_orders;
BEGIN
 IF p_tier NOT IN ('plus','pro','ultra') OR p_interval NOT IN ('monthly','yearly')
    OR p_method NOT IN ('card','wallet','card_renewal')
    OR p_full_usd <= 0 OR p_full_egp <= 0
    OR p_step1_egp <= 0 OR p_step2_egp < p_step1_egp OR p_step3_egp < p_step2_egp
    OR (COALESCE(p_country,'') <> '' AND p_country !~ '^[A-Z]{2}$')
 THEN RAISE EXCEPTION 'Invalid payment request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('subscription-promotion:' || p_user::text,0));
 step := public.subscription_intro_step(p_user, p_interval);
 step_usd := CASE step WHEN 1 THEN 1 WHEN 2 THEN 2 WHEN 3 THEN 6 ELSE NULL END;
 step_egp := CASE step WHEN 1 THEN p_step1_egp WHEN 2 THEN p_step2_egp WHEN 3 THEN p_step3_egp ELSE NULL END;
 -- Part B fix: pending-order reuse/supersede covered only discounted
 -- (ladder) orders, so a double-click / refresh at full price (month 4+,
 -- yearly) minted a second payable order and paying both extended the
 -- period twice. Reuse a fresh identical pending order at any price;
 -- supersede other fresh pendings for the same tier/interval/method.
 SELECT * INTO existing FROM public.payment_orders
  WHERE user_id = p_user AND provider = 'kashier' AND status = 'pending'
    AND purpose IS DISTINCT FROM 'gift'
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
   IF existing.tier = p_tier AND existing."interval" = p_interval AND existing.method = p_method
      AND COALESCE(existing.billing_country,'') = COALESCE(NULLIF(p_country,''),'')
      AND existing.usd_amount = COALESCE(step_usd, p_full_usd)
      AND existing.amount = CASE WHEN step > 0 THEN ceil(least(step_egp, p_full_egp)) ELSE p_full_egp END
      AND existing.created_at > now() - interval '30 minutes' THEN
     RETURN existing;
   END IF;
   UPDATE public.payment_orders SET status = 'failed'
    WHERE user_id = p_user AND provider = 'kashier' AND status = 'pending'
      AND purpose IS DISTINCT FROM 'gift'
      AND created_at > now() - interval '30 minutes';
 END IF;
 INSERT INTO public.payment_orders(
   id, user_id, tier, "interval", amount, currency, usd_amount,
   provider, method, discount_percent, billing_country)
 VALUES(
   p_order, p_user, p_tier, p_interval,
   CASE WHEN step > 0 THEN ceil(least(step_egp, p_full_egp)) ELSE p_full_egp END,
   'EGP',
   CASE WHEN step > 0 THEN step_usd ELSE p_full_usd END,
   'kashier', p_method,
   CASE WHEN step > 0
        THEN least(99, greatest(0, round((1 - step_usd / p_full_usd) * 100)::integer))
        ELSE 0 END,
   NULLIF(p_country, ''))
 RETURNING * INTO result;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.create_kashier_ladder_order(uuid,text,text,text,numeric,numeric,numeric,numeric,numeric,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_kashier_ladder_order(uuid,text,text,text,numeric,numeric,numeric,numeric,numeric,text,text) TO service_role;

-- VERIFY (read-only, after applying):
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='subscriptions'
--      and column_name in ('cancel_at_period_end','cancelled_at'); -- 2 rows
--   select indexname from pg_indexes
--    where tablename='payment_events'
--      and indexname='payment_events_polar_event_id_uniq';          -- 1 row
--   -- duplicates that would block the index (run BEFORE applying):
--   select polar_event_id, count(*) from public.payment_events
--    where polar_event_id is not null
--    group by 1 having count(*) > 1;
--   -- behaviour (test mode): settle a Plus order over an active Ultra
--   -- row -> Ultra period end unchanged; create two identical full-price
--   -- Kashier orders within 30 min -> same order id returned twice.
--
-- ROLLBACK: restore settle_payment_order from
-- docs/sql/20261222-review-loop-hardening.sql and
-- create_kashier_ladder_order from docs/sql/20261223-intro-ladder-1-2-6.sql;
-- drop index if exists public.payment_events_polar_event_id_uniq;
-- (keep the cancel columns: live code already references them.)
