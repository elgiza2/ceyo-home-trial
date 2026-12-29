-- 2026-12-30 — Dodo webhook lifecycle (owner-approved Dec 30, 2026).
-- Idempotent. Apply in Supabase SQL Editor (project kcrssdgsefhpzoidlhhm).
-- 1) Claim-first idempotency: one payment_events row per webhook-id.
--    Dedupe first if the VERIFY query returns rows.
create unique index if not exists payment_events_provider_event_id_uniq
  on public.payment_events (provider_event_id)
  where provider_event_id is not null;
-- 2) Lifecycle columns the handler writes (past_due / cancelled / cancel).
alter table public.subscriptions
  add column if not exists status text,
  add column if not exists auto_renew boolean,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists cancelled_at timestamptz;
-- VERIFY (read-only):
--   select provider_event_id, count(*) from public.payment_events
--    where provider_event_id is not null group by 1 having count(*) > 1;
--   select indexname from pg_indexes
--    where tablename='payment_events'
--      and indexname='payment_events_provider_event_id_uniq'; -- 1 row
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='subscriptions'
--      and column_name in ('status','auto_renew','cancel_at_period_end','cancelled_at'); -- 4 rows
--   select pg_get_functiondef(oid) from pg_proc
--    where proname='settle_payment_order'; -- must accept pending/failed, extend period, service_role only
