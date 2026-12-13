-- Fix: subscribed accounts hitting the FREE daily token limit (2026-12-13).
-- Apply in Supabase SQL editor (operator/Lovable). App code already
-- reconciles entitlements, so this aligns the RPCs themselves.
-- Root causes fixed here, mirroring src/lib/ceyo/usage.ts activePaidTier():
--   * _plan_for_user required current_period_end > now(), so subscriptions
--     with a NULL period end (manual/lifetime, providers without
--     next_billing_date) resolved to 'free'.
--   * plan names were exact-matched, so 'Plus' / 'ceyo_plus_monthly' /
--     legacy names (premium/business/starter) got the free cap.
--   * profile-only paid grants (no subscription row) were invisible.
-- No credits/balances are changed; paid caps stay finite per plan.

create or replace function public.plan_daily_token_limit(p_plan text)
returns integer language sql immutable set search_path = public as $$
  select case
    when lower(coalesce(p_plan,'')) ~ '(^|_)(ultra|ultimate|enterprise|business|team|elite|max|premium)(_|$)' then 1000000
    when lower(coalesce(p_plan,'')) ~ '(^|_)(pro|professional)(_|$)' then 500000
    when lower(coalesce(p_plan,'')) ~ '(^|_)(plus|starter|basic|standard)(_|$)' then 250000
    else 50000
  end;
$$;

create or replace function public._plan_for_user(p_user_id uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  v_plan text;
  v_rows integer;
begin
  select count(*) into v_rows from public.subscriptions s where s.user_id = p_user_id;
  select case
      when lower(s.plan) ~ '(^|_)(ultra|ultimate|enterprise|business|team|elite|max|premium)(_|$)' then 'ultra'
      when lower(s.plan) ~ '(^|_)(pro|professional)(_|$)' then 'pro'
      when lower(s.plan) ~ '(^|_)(plus|starter|basic|standard)(_|$)' then 'plus'
    end
    into v_plan
  from public.subscriptions s
  where s.user_id = p_user_id
    and coalesce(lower(s.status),'') not in ('expired','refunded','revoked','failed','incomplete_expired')
    and (
      (s.current_period_end is not null and s.current_period_end > now()
        and coalesce(lower(s.status),'') <> 'cancelled_immediately')
      or (s.current_period_end is null
        and coalesce(lower(s.status),'') in ('','active','trialing','past_due','paid','lifetime'))
    )
    and lower(coalesce(s.plan,'')) ~ '(plus|pro|ultra|starter|basic|standard|premium|business|team|elite|max|ultimate|enterprise|professional)'
  order by public.plan_daily_token_limit(s.plan) desc, s.current_period_end desc nulls last
  limit 1;
  if v_plan is not null then return v_plan; end if;
  -- Profile-only grant: honoured only when no subscription row exists, so an
  -- expired subscription never resurrects through a stale profile column.
  if v_rows = 0 then
    begin
      select case
          when lower(p.plan) ~ '(^|_)(ultra|ultimate|enterprise|business|team|elite|max|premium)(_|$)' then 'ultra'
          when lower(p.plan) ~ '(^|_)(pro|professional)(_|$)' then 'pro'
          when lower(p.plan) ~ '(^|_)(plus|starter|basic|standard)(_|$)' then 'plus'
        end into v_plan
      from public.profiles p where p.id = p_user_id;
    exception when undefined_column then
      v_plan := null;
    end;
    if v_plan is not null then return v_plan; end if;
  end if;
  return 'free';
end;
$$;

revoke execute on function public._plan_for_user(uuid) from public;
revoke execute on function public.plan_daily_token_limit(text) from public;
-- VERIFY (replace the uuid): select public._plan_for_user('<user-uuid>');
