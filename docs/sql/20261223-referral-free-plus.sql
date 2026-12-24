-- Free subscription ladder: every 5 completed referrals = 1 free Plus month.
-- Apply BEFORE publishing the package. Idempotent.
create table if not exists public.referral_free_rewards (
  user_id uuid not null references auth.users(id) on delete cascade,
  milestone int not null check (milestone > 0),
  granted_at timestamptz not null default now(),
  primary key (user_id, milestone)
);
alter table public.referral_free_rewards enable row level security;
drop policy if exists "own referral rewards" on public.referral_free_rewards;
create policy "own referral rewards" on public.referral_free_rewards
  for select to authenticated using (user_id = auth.uid());
grant select on public.referral_free_rewards to authenticated;
grant all on public.referral_free_rewards to service_role;

-- Counts only distinct accounts that finished onboarding, never the owner.
create or replace function public.my_free_referral_progress()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; n int; claimed int;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform public.my_referral_summary();
  select code into c from referral_marketers where owner_id = uid;
  select count(*) into n from profiles
    where referred_by = c and id <> uid and coalesce(onboarding_completed, false);
  select count(*) into claimed from referral_free_rewards where user_id = uid;
  return jsonb_build_object('code', c, 'signups', n, 'per_month', 5,
    'earned_months', n / 5, 'claimed_months', claimed,
    'claimable_months', greatest(0, n / 5 - claimed));
end $$;
revoke all on function public.my_free_referral_progress() from public, anon;
grant execute on function public.my_free_referral_progress() to authenticated;

-- Atomic claim: one reward row per milestone, so double-clicks/replays grant once.
create or replace function public.claim_free_referral_month()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; n int; claimed int; next_m int; v_end timestamptz;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform public.my_referral_summary();
  select code into c from referral_marketers where owner_id = uid for update;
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
    interval = 'monthly',
    current_period_end = greatest(now(), public.subscriptions.current_period_end) + interval '1 month'
  returning current_period_end into v_end;
  return jsonb_build_object('ok', true, 'signups', n, 'claimed_months', next_m,
    'current_period_end', v_end);
end $$;
revoke all on function public.claim_free_referral_month() from public, anon;
grant execute on function public.claim_free_referral_month() to authenticated;

-- VERIFY: select public.my_free_referral_progress();
