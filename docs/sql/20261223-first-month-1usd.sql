-- Dec 23 2026: first paid month $1 on every monthly tier, then regular price.
-- Replaces the 50% first-month offer. Apply in Supabase SQL editor (service
-- role) BEFORE publishing the matching code: the new code calls only these
-- RPCs and fails closed (PaymentsUnavailable) until they exist, so it can
-- never charge the old 50% price under $1 copy. The old
-- subscription_discount / create_kashier_promotional_order functions are
-- left untouched so the currently-live code keeps working until publish.
-- Idempotent.

-- discount_percent now records the approximate percent saved by the $1
-- month (95 Plus / 98 Pro / 99 Ultra); the charged amount is the fixed $1
-- EGP equivalent passed by the server, never derived from the percent.
DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.payment_orders'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%discount_percent%'
  LOOP
    EXECUTE format('ALTER TABLE public.payment_orders DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE public.payment_orders
  ADD CONSTRAINT payment_orders_discount_percent_check
  CHECK (discount_percent BETWEEN 0 AND 99);

-- The $1 month is the same EGP equivalent in Egypt and abroad, so the
-- amount alone cannot prove Egypt pricing at renewal; record the billing
-- country the server priced the order with (header-derived, never client).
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

-- One $1 month per account: monthly only, and only before the first paid
-- subscription order. Gift purchases and the legacy trial card check do
-- not consume it; a paid yearly order does (the account has paid before).
CREATE OR REPLACE FUNCTION public.subscription_intro_eligible(p_user uuid, p_interval text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT p_interval = 'monthly' AND count(*) = 0
 FROM public.payment_orders
 WHERE user_id = p_user AND status = 'paid'
   AND method IS DISTINCT FROM 'trial_card'
   AND purpose IS DISTINCT FROM 'gift';
$$;
REVOKE ALL ON FUNCTION public.subscription_intro_eligible(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.subscription_intro_eligible(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.create_kashier_intro_order(
  p_user uuid, p_order text, p_tier text, p_interval text,
  p_full_usd numeric, p_full_egp numeric, p_intro_egp numeric,
  p_method text, p_country text)
RETURNS public.payment_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE eligible boolean; existing public.payment_orders; result public.payment_orders;
BEGIN
 IF p_tier NOT IN ('plus','pro','ultra') OR p_interval NOT IN ('monthly','yearly')
    OR p_method NOT IN ('card','wallet','card_renewal')
    OR p_full_usd <= 0 OR p_full_egp <= 0 OR p_intro_egp <= 0
    OR (p_interval = 'monthly' AND p_intro_egp >= p_full_egp)
    OR (COALESCE(p_country,'') <> '' AND p_country !~ '^[A-Z]{2}$')
 THEN RAISE EXCEPTION 'Invalid payment request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('subscription-promotion:' || p_user::text,0));
 SELECT * INTO existing FROM public.payment_orders
  WHERE user_id = p_user AND provider = 'kashier' AND status = 'pending' AND discount_percent > 0
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
   -- Same fresh request: reuse it. Anything else (switched method/tier/
   -- country, an old 50%-era pending order, or a stale abandoned attempt)
   -- supersedes it instead of locking the user out. A superseded order
   -- that was actually paid still settles via the verified webhook.
   IF existing.tier = p_tier AND existing."interval" = p_interval AND existing.method = p_method
      AND COALESCE(existing.billing_country,'') = COALESCE(NULLIF(p_country,''),'')
      AND existing.usd_amount = 1
      AND existing.created_at > now() - interval '30 minutes' THEN
     RETURN existing;
   END IF;
   UPDATE public.payment_orders SET status = 'failed'
    WHERE user_id = p_user AND provider = 'kashier' AND status = 'pending' AND discount_percent > 0;
 END IF;
 eligible := public.subscription_intro_eligible(p_user, p_interval);
 INSERT INTO public.payment_orders(
   id, user_id, tier, "interval", amount, currency, usd_amount,
   provider, method, discount_percent, billing_country)
 VALUES(
   p_order, p_user, p_tier, p_interval,
   CASE WHEN eligible THEN ceil(p_intro_egp) ELSE p_full_egp END,
   'EGP',
   CASE WHEN eligible THEN 1 ELSE p_full_usd END,
   'kashier', p_method,
   CASE WHEN eligible THEN round((1 - 1 / p_full_usd) * 100)::integer ELSE 0 END,
   NULLIF(p_country, ''))
 RETURNING * INTO result;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.create_kashier_intro_order(uuid,text,text,text,numeric,numeric,numeric,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_kashier_intro_order(uuid,text,text,text,numeric,numeric,numeric,text,text) TO service_role;

-- VERIFY (read-only; run after applying):
-- SELECT public.subscription_intro_eligible('00000000-0000-0000-0000-000000000000','monthly'); -- true
-- SELECT public.subscription_intro_eligible('00000000-0000-0000-0000-000000000000','yearly');  -- false
-- SELECT proname FROM pg_proc WHERE proname IN ('subscription_intro_eligible','create_kashier_intro_order');
-- SELECT column_name FROM information_schema.columns
--  WHERE table_name = 'payment_orders' AND column_name = 'billing_country';
