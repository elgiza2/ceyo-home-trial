-- Ceyo Voice Control free plan (Dec 28, 2026, owner order 11:35:
-- «خليه فيه نسخه مجانيه بسيطه»). Apply once AFTER
-- 20261228-voice-control-entitlements.sql (already live). Idempotent:
-- safe to re-run. Paid plans, prices, orders and the Kashier webhook
-- grant are untouched.
--
-- Free plan, server-enforced: users without an active paid entitlement
-- get 3 calls/day (Africa/Cairo day), each capped at 2 minutes by the
-- session server, with one basic voice/model forced server-side. The
-- daily counter lives in voice_usage_sessions rows with plan='free';
-- voice_claim_free_call claims a call atomically under a per-user
-- advisory lock so parallel requests cannot exceed the limit, and the
-- client can never write these rows (no client policies/grants).

-- Allow plan='free' audit rows.
alter table public.voice_usage_sessions
  drop constraint if exists voice_usage_sessions_plan_check;
alter table public.voice_usage_sessions
  add constraint voice_usage_sessions_plan_check
  check (plan in ('free', 'voice', 'pro'));

create index if not exists voice_usage_sessions_free_idx
  on public.voice_usage_sessions (user_id, started_at desc)
  where plan = 'free';

-- ---------------------------------------------------------------------------
-- voice_claim_free_call(p_user, p_session)
--   -> (allowed boolean, used int, remaining int)
-- Service-role only. Counts today's claimed free calls (failed starts do
-- not count, so a failed token mint does not burn a free call); inserts
-- the audit row and returns allowed=true while under 3, otherwise
-- inserts nothing and returns allowed=false. The advisory transaction
-- lock serializes claims per user, so the limit cannot be raced.
-- ---------------------------------------------------------------------------

create or replace function public.voice_claim_free_call(p_user uuid, p_session uuid)
returns table (allowed boolean, used int, remaining int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used int;
  v_day_start timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('voice_free:' || p_user::text));

  v_day_start := ((now() at time zone 'Africa/Cairo')::date)::timestamp
                 at time zone 'Africa/Cairo';

  select count(*)::int into v_used
    from public.voice_usage_sessions
   where user_id = p_user
     and plan = 'free'
     and state in ('active', 'ended', 'interrupted')
     and started_at >= v_day_start;

  if v_used >= 3 then
    return query select false, v_used, 0;
    return;
  end if;

  insert into public.voice_usage_sessions (id, user_id, plan, state)
  values (p_session, p_user, 'free', 'active');

  return query select true, v_used + 1, 3 - (v_used + 1);
end;
$$;

-- Clients can never claim or count free calls themselves.
revoke execute on function public.voice_claim_free_call(uuid, uuid) from public, anon, authenticated;
grant execute on function public.voice_claim_free_call(uuid, uuid) to service_role;

-- Explicit service-role table grants (belt and braces; RLS stays on and
-- client roles keep only their owner-SELECT policies from the base SQL).
grant select, insert, update, delete on public.voice_plan_entitlements to service_role;
grant select, insert, update, delete on public.voice_payment_orders to service_role;
grant select, insert, update, delete on public.voice_usage_sessions to service_role;

-- Rollback (manual; free calls stop, paid plans unaffected):
--   drop function if exists public.voice_claim_free_call(uuid, uuid);
