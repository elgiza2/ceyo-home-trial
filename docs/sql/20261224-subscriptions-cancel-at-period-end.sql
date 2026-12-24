-- 2026-12-24 security audit Part A — fix for live 400:
--   GET /rest/v1/subscriptions 42703
--   column subscriptions.cancel_at_period_end does not exist
-- STATUS: NOT APPLIED. Do not run against production without Hamza's
-- approval / the operator publish flow. Idempotent: safe to re-run.
-- This is the subscriptions-only subset of the existing, unapplied
-- docs/sql/20261222-attribution-and-cancel.sql in the worktree
-- (which also adds payment_orders.attribution). Applying either file
-- fixes the 400; applying both is harmless (IF NOT EXISTS / OR REPLACE).

alter table public.subscriptions
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists cancelled_at timestamptz;

-- Re-subscribing / redeeming a gift extends current_period_end; clear the
-- stale cancel flag in the same write so a freshly paid period is not
-- shown as cancelled. The cancel write itself does not extend the period,
-- so it never trips this trigger.
create or replace function public.subscriptions_clear_cancel_on_extend()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.cancel_at_period_end
     and new.current_period_end is not null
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

-- PostgREST schema cache: after DDL, reload so the REST API sees the
-- new columns immediately instead of returning 42703/PGRST204.
notify pgrst, 'reload schema';

-- VERIFY (read-only, after applying):
--   select column_name, data_type, column_default
--     from information_schema.columns
--    where table_schema = 'public' and table_name = 'subscriptions'
--      and column_name in ('cancel_at_period_end', 'cancelled_at');
--   -- Expected: 2 rows.
--   select tgname from pg_trigger
--    where tgname = 'subscriptions_clear_cancel_on_extend';
--   -- Expected: 1 row.
--   -- Then, signed in as a test account, open /settings/subscription:
--   -- the GET /rest/v1/subscriptions?select=cancel_at_period_end request
--   -- must return 200 (was 400 / 42703).
--
-- ROLLBACK:
--   drop trigger if exists subscriptions_clear_cancel_on_extend on public.subscriptions;
--   drop function if exists public.subscriptions_clear_cancel_on_extend();
--   alter table public.subscriptions
--     drop column if exists cancel_at_period_end,
--     drop column if exists cancelled_at;
--   notify pgrst, 'reload schema';
