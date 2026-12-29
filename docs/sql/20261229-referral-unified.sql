-- Unified referral system (Hamza, Dec 29 2026). ONE system, one page.
-- A referral counts ONLY when the invited person actually pays the $1
-- intro subscription (a paid order/event worth >= $0.99). Every 5 paid
-- referrals unlock one reward stage:
--   stage 1 -> 15 free days, stage 2 -> 15 more free days,
--   stage 3+ -> $10 of real usage credit each, capped at $250 per user.
-- Displayed $10 is really $10 (1000 credits per USD, MC_PER_USD).
-- Apply BEFORE claiming works live. Idempotent. Needs owner approval:
-- this is a production database change.
create table if not exists public.referral_rewards (
  user_id uuid not null references auth.users(id) on delete cascade,
  stage int not null check (stage > 0),
  kind text not null check (kind in ('free_days','credit')),
  free_days int not null default 0,
  credit_usd numeric not null default 0,
  granted_at timestamptz not null default now(),
  primary key (user_id, stage)
);
alter table public.referral_rewards enable row level security;
drop policy if exists "own referral rewards" on public.referral_rewards;
create policy "own referral rewards" on public.referral_rewards
  for select to authenticated using (user_id = auth.uid());
revoke all on public.referral_rewards from public, anon;
grant select on public.referral_rewards to authenticated;
grant all on public.referral_rewards to service_role;

-- Distinct invited accounts (never the owner) with a real paid
-- subscription order/event of at least $0.99. Signups alone never count;
-- failed/refunded orders are not 'paid', so they never count either.
create or replace function public.referral_paid_count(p_code text, p_uid uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select p.id from profiles p
      where p.referred_by = p_code and p.id <> p_uid
        and exists (
          select 1 from payment_orders o
          where o.user_id = p.id and o.status = 'paid'
            and coalesce(o.usd_amount, 0) >= 0.99
        )
    union
    select e.user_id from referral_events e
      where e.code = p_code and e.event = 'payment'
        and e.user_id is not null and e.user_id <> p_uid
        and coalesce(e.usd_amount, 0) >= 0.99
  ) paid_users;
$$;
revoke all on function public.referral_paid_count(text, uuid) from public, anon, authenticated;
grant execute on function public.referral_paid_count(text, uuid) to service_role;

create or replace function public.my_referral_progress()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; paid int; signups int;
        claimed int; credit_claimed numeric; earned int; claimable int := 0;
        stage int; credit numeric;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform public.my_referral_summary();
  select code into c from referral_marketers where owner_id = uid;
  paid := public.referral_paid_count(c, uid);
  select count(*) into signups from profiles
    where referred_by = c and id <> uid;
  select count(*), coalesce(sum(credit_usd), 0) into claimed, credit_claimed
    from referral_rewards where user_id = uid;
  earned := paid / 5;
  credit := credit_claimed;
  for stage in claimed + 1 .. earned loop
    if stage > 2 and credit >= 250 then exit; end if;
    claimable := claimable + 1;
    if stage > 2 then credit := credit + least(10, 250 - credit); end if;
  end loop;
  return jsonb_build_object(
    'code', c, 'signups', signups, 'paid_referrals', paid,
    'per_reward', 5, 'earned_stages', earned, 'claimed_stages', claimed,
    'claimable_stages', claimable,
    'credit_claimed_usd', credit_claimed, 'credit_cap_usd', 250);
end $$;
revoke all on function public.my_referral_progress() from public, anon;
grant execute on function public.my_referral_progress() to authenticated;

-- Atomic claim: one reward row per stage, so double-clicks/replays and
-- concurrent claims grant exactly once. Server decides the reward kind;
-- the client cannot choose or inflate it.
create or replace function public.claim_referral_reward()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); c text; paid int; claimed int;
        credit_claimed numeric; next_stage int; v_kind text;
        v_days int := 0; v_credit numeric := 0; v_end timestamptz;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform public.my_referral_summary();
  -- Row lock serializes concurrent claims for this user.
  select code into c from referral_marketers where owner_id = uid for update;
  paid := public.referral_paid_count(c, uid);
  select count(*), coalesce(sum(credit_usd), 0) into claimed, credit_claimed
    from referral_rewards where user_id = uid;
  next_stage := claimed + 1;
  if paid / 5 < next_stage then
    return jsonb_build_object('ok', false, 'reason', 'not_ready',
      'paid_referrals', paid, 'claimed_stages', claimed);
  end if;
  if next_stage <= 2 then
    v_kind := 'free_days'; v_days := 15;
  else
    if credit_claimed >= 250 then
      return jsonb_build_object('ok', false, 'reason', 'cap_reached',
        'paid_referrals', paid, 'claimed_stages', claimed,
        'credit_claimed_usd', credit_claimed);
    end if;
    v_kind := 'credit'; v_credit := least(10, 250 - credit_claimed);
  end if;
  insert into referral_rewards(user_id, stage, kind, free_days, credit_usd)
    values (uid, next_stage, v_kind, v_days, v_credit)
  on conflict (user_id, stage) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already_claimed',
      'paid_referrals', paid, 'claimed_stages', claimed);
  end if;
  if v_kind = 'free_days' then
    insert into public.subscriptions(user_id, plan, interval, provider, current_period_end)
      values (uid, 'plus', 'monthly', 'referral', now() + interval '15 days')
    on conflict (user_id) do update set
      plan = case when public.subscriptions.current_period_end > now()
                    and public.subscriptions.plan in ('pro','ultra')
                  then public.subscriptions.plan else 'plus' end,
      interval = 'monthly',
      current_period_end = greatest(now(), public.subscriptions.current_period_end)
                           + interval '15 days'
    returning current_period_end into v_end;
  else
    -- Real usage credit: 1000 credits = $1 (MC_PER_USD), so $10 = 10000.
    perform public.add_credits(uid, v_credit * 1000,
      'Referral reward stage ' || next_stage);
  end if;
  return jsonb_build_object('ok', true, 'kind', v_kind,
    'free_days', v_days, 'credit_usd', v_credit, 'stage', next_stage,
    'paid_referrals', paid, 'claimed_stages', next_stage,
    'credit_claimed_usd', credit_claimed + v_credit,
    'current_period_end', v_end);
end $$;
revoke all on function public.claim_referral_reward() from public, anon;
grant execute on function public.claim_referral_reward() to authenticated;

-- VERIFY (as a signed-in user): select public.my_referral_progress();
-- ROLLBACK: drop function public.claim_referral_reward();
--           drop function public.my_referral_progress();
--           drop function public.referral_paid_count(text, uuid);
--           -- keep referral_rewards rows (granted rewards are real).
