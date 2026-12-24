-- 2026-12-24 — Campaign attribution on the user (audit 5/8).
-- STATUS: NOT APPLIED LIVE. Operator applies in Supabase before/with the
-- batch publish, together with 20261222-attribution-and-cancel.sql
-- (payment_orders.attribution). Until applied, the signup attribution
-- write is a silent no-op and only order-level attribution exists.
--
-- First/last-touch UTM + click IDs captured after analytics consent,
-- sanitized server-side (src/lib/analytics/attribution.ts). Written once
-- at signup (first touch immutable); last touch may refresh on a later
-- consented landing. Shape matches payment_orders.attribution.

alter table public.profiles
  add column if not exists attribution jsonb;

create index if not exists profiles_attribution_source_idx
  on public.profiles ((attribution -> 'first' ->> 'utm_source'))
  where attribution is not null;

-- VERIFY (read-only, after applying):
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'profiles'
--      and column_name = 'attribution';
-- Expected: 1 row.
