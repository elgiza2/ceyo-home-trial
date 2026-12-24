-- =====================================================================
-- STEP 05 — Schema drift: cancel_at_period_end (live 400/42703) +
-- referral free-month RPCs (live 404/PGRST202). Idempotent.
-- Fixes vs old sql-ordered 02: prerequisite STOP with a clear message
-- (instead of creating RPCs that break at runtime), per-user advisory
-- lock on claim, subscriptions.status reactivated when present,
-- referral_free_rewards grants revoked from PUBLIC too (Supabase default
-- privileges can auto-grant new public tables), service_role granted on
-- the RPCs. Claiming never downgrades a yearly pro/ultra row and mirrors
-- profiles.plan upward only.
-- STOP before this step if 00-V10 shows dup_subscriptions_user > 0 or
-- dup_referral_marketer_owner > 0 (upsert/lock assumptions).
-- =====================================================================
begin;

do $$ begin
  if to_regprocedure('public.my_referral_summary()') is null then
    raise exception 'STOP step 05: public.my_referral_summary() missing live (00-V6); referral RPCs depend on it';
  end if;
  if to_regclass('public.referral_marketers') is null
     or to_regclass('public.profiles') is null
     or to_regclass('public.subscriptions') is null then
    raise exception 'STOP step 05: referral_marketers/profiles/subscriptions table missing live';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema='public' and table_name='profiles'
                   and column_name='onboarding_completed') then
    raise exception 'STOP step 05: profiles.onboarding_completed missing; referral counting would break at runtime';
  end if;
end $$;

alter table public.subscriptions
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists cancelled_at timestamptz;

create or replace function public.subscriptions_clear_cancel_on_extend()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.cancel_at_period_end and new.current_period_end is not null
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

create table if not exists public.referral_free_rewards (
  user_id uuid not null references auth.users(id) on delete cascade,
  milestone int not null check (milestone > 0),
  granted_at timestamptz not null default now(),
  primary key (user_id, milestone)
);
alter table public.referral_free_rewards enable row level security;
revoke all on public.referral_free_rewards from public, anon, authenticated;
grant select on public.referral_free_rewards to authenticated;
grant all on public.referral_free_rewards to service_role;
drop policy if exists "own referral rewards" on public.referral_free_rewards;
create policy "own referral rewards" on public.referral_free_rewards
  for select to authenticated using (user_id = auth.uid());

create or replace function public.my_free_referral_progress()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; n int; claimed int;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform public.my_referral_summary();
  select code into c from referral_marketers where owner_id = uid
    order by created_at limit 1;
  select count(*) into n from profiles
    where referred_by = c and id <> uid and coalesce(onboarding_completed, false);
  select count(*) into claimed from referral_free_rewards where user_id = uid;
  return jsonb_build_object('code', c, 'signups', n, 'per_month', 5,
    'earned_months', n / 5, 'claimed_months', claimed,
    'claimable_months', greatest(0, n / 5 - claimed));
end $$;
revoke all on function public.my_free_referral_progress() from public, anon;
grant execute on function public.my_free_referral_progress()
  to authenticated, service_role;

create or replace function public.claim_free_referral_month()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; n int; claimed int; next_m int; v_end timestamptz;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform pg_advisory_xact_lock(hashtextextended('referral-claim:' || uid::text, 0));
  perform public.my_referral_summary();
  select code into c from referral_marketers where owner_id = uid
    order by created_at limit 1 for update;
  select count(*) into n from profiles
    where referred_by = c and id <> uid and coalesce(onboarding_completed, false);
  select count(*) into claimed from referral_free_rewards where user_id = uid;
  if n / 5 <= claimed then
    return jsonb_build_object('ok', false, 'signups', n, 'claimed_months', claimed);
  end if;
  next_m := claimed + 1;
  insert into referral_free_rewards(user_id, milestone) values (uid, next_m)
    on conflict (user_id, milestone) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'signups', n, 'claimed_months', claimed);
  end if;
  insert into public.subscriptions(user_id, plan, interval, provider, current_period_end)
    values (uid, 'plus', 'monthly', 'referral', now() + interval '1 month')
  on conflict (user_id) do update set
    plan = case when public.subscriptions.current_period_end > now()
                  and public.subscriptions.plan in ('pro','ultra')
                then public.subscriptions.plan else 'plus' end,
    interval = case when public.subscriptions.current_period_end > now()
                      and public.subscriptions.plan in ('pro','ultra')
                    then public.subscriptions.interval else 'monthly' end,
    current_period_end = greatest(now(), public.subscriptions.current_period_end)
                         + interval '1 month'
  returning current_period_end into v_end;
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='subscriptions' and column_name='status') then
    execute 'update public.subscriptions set status = ''active'' where user_id = $1'
      using uid;
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public'
             and table_name='profiles' and column_name='plan') then
    execute $q$update public.profiles set plan = 'plus' where id = $1
      and (case lower(coalesce(plan,'')) when 'ultra' then 3 when 'pro' then 2
                when 'plus' then 1 else 0 end) < 1$q$ using uid;
  end if;
  return jsonb_build_object('ok', true, 'signups', n, 'claimed_months', next_m,
    'current_period_end', v_end);
end $$;
revoke all on function public.claim_free_referral_month() from public, anon;
grant execute on function public.claim_free_referral_month()
  to authenticated, service_role;
commit;
notify pgrst, 'reload schema';

-- VERIFY (save as 05-verify): expect 4 rows (2 columns + 2 RPCs).
select 'column' as kind, column_name as name from information_schema.columns
where table_schema='public' and table_name='subscriptions'
  and column_name in ('cancel_at_period_end','cancelled_at')
union all
select 'rpc', proname from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public'
  and proname in ('my_free_referral_progress','claim_free_referral_month')
order by 1, 2;

-- ROLLBACK: keep the cancel columns (live code reads them). Dropping the
-- referral RPCs reintroduces the 404; only do it with a code rollback.
-- Residual (product, not SQL): 5 Sybil signups = 1 free Plus month,
-- repeatable; no payment/device signal. Marketing decision required.
