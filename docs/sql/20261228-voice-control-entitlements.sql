-- Ceyo Voice Control entitlements (Dec 28, 2026) — DO NOT APPLY blindly:
-- review, then apply once in the Supabase SQL editor / migration flow.
-- This file was prepared offline; it has NOT been applied to any database.
--
-- Product (owner decision Dec 28, 2026): Kashier only, NO minute quota.
--   voice = $5/month  = phone control + basic voices/models
--   pro   = $10/month = phone control + all voices/models + speed/priority
-- There is no minute balance anywhere: nothing is decremented, reserved,
-- or displayed. The client is never trusted for plan/price: orders are
-- priced on the server (src/lib/voiceControl/plans.ts is the catalogue),
-- and only the signature-verified Kashier webhook may grant, via
-- voice_grant_entitlement. All writes are service-role only.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.voice_plan_entitlements (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  plan         text not null check (plan in ('voice', 'pro')),
  status       text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  period_start timestamptz not null,
  period_end   timestamptz not null,
  provider     text not null default 'kashier',
  provider_ref text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.voice_payment_orders (
  id           text primary key, -- server-generated: ceyo_vc_<uuid hex>
  user_id      uuid not null references auth.users (id) on delete cascade,
  plan         text not null check (plan in ('voice', 'pro')),
  amount_egp   numeric not null check (amount_egp > 0), -- server-priced via usdToEgp
  currency     text not null default 'EGP' check (currency = 'EGP'),
  usd_price    numeric not null check (usd_price > 0),  -- catalogue USD (5 / 10)
  status       text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  provider_ref text, -- Kashier transaction id, set on grant
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
create index if not exists voice_payment_orders_user_idx
  on public.voice_payment_orders (user_id, created_at desc);
create index if not exists voice_payment_orders_status_idx
  on public.voice_payment_orders (status, created_at desc);

-- Audit only: one row per voice-control call so session/end can verify
-- ownership and support can see call history. No duration is charged,
-- no balance exists, and rows are never read to gate a call.
create table if not exists public.voice_usage_sessions (
  id         uuid primary key, -- = voice sessionId minted for the call
  user_id    uuid not null references auth.users (id) on delete cascade,
  plan       text not null check (plan in ('voice', 'pro')),
  state      text not null default 'active' check (state in ('active', 'ended', 'failed', 'interrupted')),
  started_at timestamptz not null default now(),
  ended_at   timestamptz
);
create index if not exists voice_usage_sessions_user_idx
  on public.voice_usage_sessions (user_id, started_at desc);

-- ---------------------------------------------------------------------------
-- RLS: owner may SELECT own entitlement/orders; NO client writes anywhere.
-- voice_usage_sessions has no client policy at all (service-role only).
-- ---------------------------------------------------------------------------

alter table public.voice_plan_entitlements enable row level security;
alter table public.voice_payment_orders    enable row level security;
alter table public.voice_usage_sessions    enable row level security;

revoke all on public.voice_plan_entitlements from public, anon, authenticated;
revoke all on public.voice_payment_orders    from public, anon, authenticated;
revoke all on public.voice_usage_sessions    from public, anon, authenticated;
grant select on public.voice_plan_entitlements to authenticated;
grant select on public.voice_payment_orders    to authenticated;
-- service_role bypasses RLS and keeps full access by default.

drop policy if exists voice_entitlements_select_own on public.voice_plan_entitlements;
create policy voice_entitlements_select_own
  on public.voice_plan_entitlements for select to authenticated
  using (user_id = auth.uid());

drop policy if exists voice_orders_select_own on public.voice_payment_orders;
create policy voice_orders_select_own
  on public.voice_payment_orders for select to authenticated
  using (user_id = auth.uid());
-- Deliberately no insert/update/delete policies for any client role.

-- ---------------------------------------------------------------------------
-- voice_grant_entitlement(p_order, p_ref) -> boolean
-- Called ONLY by the signature-verified Kashier webhook (service role).
-- Idempotent: a paid/failed/unknown order returns false and changes
-- nothing, so a replayed webhook never grants twice and never extends
-- twice. Rules (mirrored by simulateGrant in plans.ts):
--   * no/expired entitlement -> fresh 30-day period.
--   * active entitlement -> period_end += 30 days (from current
--     period_end), and the plan stays the higher-rank one for the whole
--     active period (a downgrade purchase adds its time but never strips
--     already-paid pro access; the lower plan applies from the next
--     fresh period).
-- ---------------------------------------------------------------------------

create or replace function public.voice_grant_entitlement(p_order text, p_ref text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.voice_payment_orders%rowtype;
  v_ent   public.voice_plan_entitlements%rowtype;
  v_rank int;
  v_current_rank int;
begin
  select * into v_order from public.voice_payment_orders
   where id = p_order for update;
  if not found or v_order.status <> 'pending' then
    return false; -- unknown, already paid (replay), or failed: grant nothing
  end if;

  v_rank := case v_order.plan when 'pro' then 2 else 1 end;

  update public.voice_payment_orders
     set status = 'paid', paid_at = now(), provider_ref = p_ref
   where id = p_order;

  select * into v_ent from public.voice_plan_entitlements
   where user_id = v_order.user_id for update;

  if found and v_ent.status = 'active' and v_ent.period_end > now() then
    v_current_rank := case v_ent.plan when 'pro' then 2 else 1 end;
    update public.voice_plan_entitlements
       set plan = case when v_rank >= v_current_rank then v_order.plan else v_ent.plan end,
           period_end = v_ent.period_end + interval '30 days',
           provider = 'kashier',
           provider_ref = p_ref,
           updated_at = now()
     where user_id = v_order.user_id;
  else
    insert into public.voice_plan_entitlements
      (user_id, plan, status, period_start, period_end,
       provider, provider_ref, updated_at)
    values
      (v_order.user_id, v_order.plan, 'active', now(), now() + interval '30 days',
       'kashier', p_ref, now())
    on conflict (user_id) do update
       set plan = excluded.plan, status = 'active',
           period_start = excluded.period_start, period_end = excluded.period_end,
           provider = 'kashier', provider_ref = excluded.provider_ref,
           updated_at = now();
  end if;
  return true;
end;
$$;

-- The grant RPC is service-role only. Clients can never grant themselves.
revoke execute on function public.voice_grant_entitlement(text, text) from public, anon, authenticated;
grant execute on function public.voice_grant_entitlement(text, text) to service_role;

-- Explicit service-role table access (do not rely on default privileges,
-- which were tightened in the Dec 2026 security passes).
grant all on public.voice_plan_entitlements to service_role;
grant all on public.voice_payment_orders to service_role;
grant all on public.voice_usage_sessions to service_role;

-- Rollback (manual, only if needed before any real payment):
--   drop function if exists public.voice_grant_entitlement(text, text);
--   drop table if exists public.voice_usage_sessions;
--   drop table if exists public.voice_payment_orders;
--   drop table if exists public.voice_plan_entitlements;
