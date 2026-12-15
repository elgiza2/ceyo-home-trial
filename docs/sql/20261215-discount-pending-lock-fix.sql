-- Fix Dec 15: wrong 60% second-month discount + permanent pending-order lock.
-- Chosen offer is only 50% off the first paid month; there is no 60% renewal.
-- A pending discounted order must never block checkout forever: a new request
-- supersedes (fails) the abandoned pending one instead of raising
-- 'Please complete your pending discounted payment first'. If the superseded
-- order was actually paid, the verified webhook/reconcile can still settle it
-- (settle_payment_order accepts 'failed'), so nobody pays without activation.
-- Apply in Supabase SQL editor (service role). Idempotent.

CREATE OR REPLACE FUNCTION public.subscription_discount(p_user uuid, p_interval text)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT CASE WHEN p_interval <> 'monthly' THEN 0
 WHEN count(*) = 0 THEN 50 ELSE 0 END::integer
 FROM public.payment_orders
 WHERE user_id = p_user AND status = 'paid'
   AND method IS DISTINCT FROM 'trial_card'
   AND purpose IS DISTINCT FROM 'gift';
$$;
REVOKE ALL ON FUNCTION public.subscription_discount(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.subscription_discount(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.create_kashier_promotional_order(p_user uuid,p_order text,p_tier text,p_interval text,p_full_usd numeric,p_full_egp numeric,p_method text)
RETURNS public.payment_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE discount integer; existing public.payment_orders; result public.payment_orders;
BEGIN
 IF p_tier NOT IN ('plus','pro','ultra') OR p_interval NOT IN ('monthly','yearly') OR p_method NOT IN ('card','wallet','card_renewal') OR p_full_usd<=0 OR p_full_egp<=0 THEN RAISE EXCEPTION 'Invalid payment request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('subscription-promotion:' || p_user::text,0));
 SELECT * INTO existing FROM public.payment_orders
  WHERE user_id=p_user AND provider='kashier' AND status='pending' AND discount_percent>0
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
   -- Same fresh request: reuse it. Anything else (switched method/tier, or a
   -- stale abandoned attempt) supersedes it instead of locking the user out.
   IF existing.tier=p_tier AND existing."interval"=p_interval AND existing.method=p_method
      AND existing.created_at > now() - interval '30 minutes' THEN
     RETURN existing;
   END IF;
   UPDATE public.payment_orders SET status='failed'
    WHERE user_id=p_user AND provider='kashier' AND status='pending' AND discount_percent>0;
 END IF;
 discount := public.subscription_discount(p_user,p_interval);
 INSERT INTO public.payment_orders(id,user_id,tier,"interval",amount,currency,usd_amount,provider,method,discount_percent)
 VALUES(p_order,p_user,p_tier,p_interval,ceil(p_full_egp*(100-discount)/100),'EGP',round(p_full_usd*(100-discount)/100,2),'kashier',p_method,discount)
 RETURNING * INTO result;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.create_kashier_promotional_order(uuid,text,text,text,numeric,numeric,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_kashier_promotional_order(uuid,text,text,text,numeric,numeric,text) TO service_role;

-- Verified payment must activate even if the order was superseded/failed
-- locally first. All callers verify payment before calling (signed Kashier
-- webhook with amount match, wallet reconcile, saved-card charge result).
CREATE OR REPLACE FUNCTION public.settle_payment_order(p_order text, p_ref text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.payment_orders%ROWTYPE;
BEGIN
  UPDATE public.payment_orders SET status='paid',provider_ref=p_ref
   WHERE id=p_order AND status IN ('pending','failed') RETURNING * INTO o;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.purpose = 'gift' THEN
    UPDATE public.gift_cards SET status='paid' WHERE order_id=o.id AND status='pending';
    IF NOT FOUND THEN RAISE EXCEPTION 'Gift card could not be activated'; END IF;
    RETURN true;
  END IF;
  INSERT INTO public.subscriptions(user_id,plan,interval,provider,current_period_end,last_order_id)
    VALUES(o.user_id,o.tier,o.interval,o.provider,now()+CASE WHEN o.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END,o.id)
  ON CONFLICT(user_id) DO UPDATE SET plan=EXCLUDED.plan,interval=EXCLUDED.interval,provider=EXCLUDED.provider,last_order_id=EXCLUDED.last_order_id,
    current_period_end=GREATEST(now(),subscriptions.current_period_end)+CASE WHEN EXCLUDED.interval='yearly' THEN interval '1 year' ELSE interval '1 month' END;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.settle_payment_order(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_payment_order(text,text) TO service_role;

-- Unblock anyone currently stuck behind an old pending discounted order.
UPDATE public.payment_orders SET status='failed'
 WHERE provider='kashier' AND status='pending' AND discount_percent>0
   AND created_at < now() - interval '30 minutes';
