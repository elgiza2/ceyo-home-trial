-- Fix Dec 19: subscribed (Premium/Plus) account still on the free limit.
-- Apply in Supabase SQL editor (service role) with the app publish.
-- Root causes:
--   * free cap raised to 500k sat ABOVE Plus 250k, so a subscriber was
--     stopped earlier than a free account. Paid caps are floored at free.
--   * settle_payment_order wrote subscriptions but never profiles.plan,
--     and never reset a dead status on renewal, so surfaces reading the
--     profile/status kept the account free after payment.
-- No credits/balances changed; paid caps stay finite.

create or replace function public.plan_daily_token_limit(p_plan text)
returns integer language sql immutable set search_path = public as $$
  select greatest(500000, case
    when lower(coalesce(p_plan,'')) ~ '(^|_)(ultra|ultimate|enterprise|business|team|elite|max|premium)(_|$)' then 1000000
    when lower(coalesce(p_plan,'')) ~ '(^|_)(pro|professional)(_|$)' then 500000
    when lower(coalesce(p_plan,'')) ~ '(^|_)(plus|starter|basic|standard|paid|member|subscriber|subscription)(_|$)' then 250000
    else 500000
  end);
$$;
revoke execute on function public.plan_daily_token_limit(text) from public;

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
  -- Keep every surface in step: profile plan mirrors the paid tier, and a
  -- renewed row loses any dead status it carried (status column is live
  -- only in some schemas, so set it dynamically when present).
  BEGIN
    UPDATE public.profiles SET plan=o.tier WHERE id=o.user_id;
  EXCEPTION WHEN undefined_column THEN NULL;
  END;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='subscriptions' AND column_name='status') THEN
    EXECUTE 'UPDATE public.subscriptions SET status=''active'' WHERE user_id=$1' USING o.user_id;
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.settle_payment_order(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.settle_payment_order(text,text) TO service_role;

-- Backfill: accounts already subscribed but profile still free.
DO $$
BEGIN
  UPDATE public.profiles p SET plan=s.plan
  FROM public.subscriptions s
  WHERE s.user_id=p.id AND s.current_period_end > now()
    AND lower(coalesce(s.plan,'')) ~ '(plus|pro|ultra|premium|starter|basic|standard|business|team|elite|max|ultimate|enterprise|professional)'
    AND lower(coalesce(p.plan,'free')) IN ('free','trial','');
EXCEPTION WHEN undefined_column THEN NULL;
END $$;
-- VERIFY: select public.plan_daily_token_limit('plus'); -- expect 500000
