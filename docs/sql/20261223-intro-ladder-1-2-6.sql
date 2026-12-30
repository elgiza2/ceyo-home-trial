-- Dec 23 2026: intro ladder $1 / $2 / $6 for the first three paid monthly
-- subscription months on every tier, then the regular price
-- ($20/$60/$120; Egypt EGP 350/1,050/2,100) from month four. Replaces the
-- $1-first-month-only offer and the cancelled 7-day free trial (no new
-- trial starts; that is enforced in code, cancel_trial stays for legacy
-- active trials).
--
-- DEPLOY ORDER: apply this SQL in Supabase (service role) FIRST, then
-- publish the matching code. The new code calls only these RPCs and
-- fails closed (PaymentsUnavailable) until they exist, so it can never
-- charge the old $1-only or full price under ladder copy. The previous
-- subscription_intro_eligible / create_kashier_intro_order functions are
-- left untouched so the currently-live code keeps working until publish;
-- drop them in a later cleanup once the ladder code is live.
-- Idempotent.

-- discount_percent records the approximate percent saved at the current
-- ladder step; the charged amount is the fixed step EGP equivalent
-- passed by the server, never derived from the percent.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.payment_orders'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%discount_percent%'
      AND pg_get_constraintdef(oid) NOT ILIKE '%BETWEEN 0 AND 99%'
  LOOP
    EXECUTE format('ALTER TABLE public.payment_orders DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.payment_orders'::regclass
                   AND conname = 'payment_orders_discount_percent_check') THEN
    ALTER TABLE public.payment_orders
      ADD CONSTRAINT payment_orders_discount_percent_check
      CHECK (discount_percent BETWEEN 0 AND 99);
  END IF;
END $$;

-- Ladder step amounts are the same EGP equivalent in Egypt and abroad,
-- so the amount alone cannot prove Egypt pricing at renewal; record the
-- billing country the server priced the order with (header-derived,
-- never client). (Same column as 20261223-first-month-1usd.sql, repeated
-- so this file is self-contained if that one was never applied.)
ALTER TABLE public.payment_orders ADD COLUMN IF NOT EXISTS billing_country text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                 WHERE conrelid = 'public.payment_orders'::regclass
                   AND conname = 'payment_orders_billing_country_check') THEN
    ALTER TABLE public.payment_orders
      ADD CONSTRAINT payment_orders_billing_country_check
      CHECK (billing_country IS NULL OR billing_country ~ '^[A-Z]{2}$');
  END IF;
END $$;

-- Current ladder step for an account: 1, 2 or 3, or 0 when the ladder
-- does not apply. The step is the count of prior paid MONTHLY
-- subscription orders across all providers (Kashier, Play, Dodo, ...):
-- 0 prior -> step 1 ($1), 1 -> step 2 ($2), 2 -> step 3 ($6),
-- 3 or more -> 0 (regular price). Gift purchases and the legacy trial
-- card check never consume a step. Any prior paid YEARLY subscription
-- order ends the ladder (0), and a yearly purchase itself is never
-- discounted. Renewals therefore advance to the next step on their own:
-- each paid ladder month is one more paid monthly order.
CREATE OR REPLACE FUNCTION public.subscription_intro_step(p_user uuid, p_interval text)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT CASE
   WHEN p_interval <> 'monthly' THEN 0
   WHEN EXISTS (
     SELECT 1 FROM public.payment_orders
     WHERE user_id = p_user AND status = 'paid' AND "interval" = 'yearly'
       AND coalesce(method, '') NOT IN ('trial_card', 'promo', 'free_code')
       AND purpose IS DISTINCT FROM 'gift'
   ) THEN 0
   ELSE CASE (
     SELECT count(*) FROM public.payment_orders
     WHERE user_id = p_user AND status = 'paid' AND "interval" = 'monthly'
       AND coalesce(method, '') NOT IN ('trial_card', 'promo', 'free_code')
       AND purpose IS DISTINCT FROM 'gift'
   )
     WHEN 0 THEN 1
     WHEN 1 THEN 2
     WHEN 2 THEN 3
     ELSE 0
   END
 END;
$$;
REVOKE ALL ON FUNCTION public.subscription_intro_step(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.subscription_intro_step(uuid,text) TO service_role;

-- Atomic ladder order: the step is re-decided inside the advisory lock
-- at order creation, so concurrent checkouts/renewals can never sell the
-- same step twice or skip one. The server passes the live-FX EGP
-- equivalents of $1/$2/$6; the current step's amount is charged (never
-- more than the full EGP price, which only matters if FX ever pushes
-- the $6 equivalent past Egypt's fixed EGP 350 Plus price), otherwise
-- the full price. usd_amount records 1/2/6 at a step, else the full USD.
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
 SELECT * INTO existing FROM public.payment_orders
  WHERE user_id = p_user AND provider = 'kashier' AND status = 'pending' AND discount_percent > 0
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
   -- Same fresh request at the same ladder step: reuse it. Anything else
   -- (switched method/tier/country, a pending order from an older offer
   -- era or a different step, or a stale abandoned attempt) supersedes
   -- it instead of locking the user out. A superseded order that was
   -- actually paid still settles via the verified webhook.
   IF step > 0
      AND existing.tier = p_tier AND existing."interval" = p_interval AND existing.method = p_method
      AND COALESCE(existing.billing_country,'') = COALESCE(NULLIF(p_country,''),'')
      AND existing.usd_amount = step_usd
      AND existing.created_at > now() - interval '30 minutes' THEN
     RETURN existing;
   END IF;
   UPDATE public.payment_orders SET status = 'failed'
    WHERE user_id = p_user AND provider = 'kashier' AND status = 'pending' AND discount_percent > 0;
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

-- VERIFY (read-only; run after applying):
-- SELECT public.subscription_intro_step('00000000-0000-0000-0000-000000000000','monthly'); -- 1 (no paid orders)
-- SELECT public.subscription_intro_step('00000000-0000-0000-0000-000000000000','yearly');  -- 0
-- SELECT proname FROM pg_proc WHERE proname IN ('subscription_intro_step','create_kashier_ladder_order');
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'payment_orders' AND column_name = 'billing_country';
-- Step distribution across accounts with paid monthly orders (sanity):
-- SELECT paid_monthly, count(*) FROM (
--   SELECT user_id, count(*) AS paid_monthly FROM public.payment_orders
--   WHERE status = 'paid' AND "interval" = 'monthly'
--     AND coalesce(method, '') NOT IN ('trial_card', 'promo', 'free_code') AND purpose IS DISTINCT FROM 'gift'
--   GROUP BY user_id) s GROUP BY paid_monthly ORDER BY paid_monthly;
