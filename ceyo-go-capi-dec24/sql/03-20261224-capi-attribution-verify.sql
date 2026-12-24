-- 2026-12-24 — READ-ONLY verification for Meta CAPI / Purchase /
-- Attribution lane. Run AFTER, in this order:
--   1. docs/sql/20261222-attribution-and-cancel.sql   (payment_orders.attribution)
--   2. docs/sql/20261224-user-attribution.sql         (profiles.attribution)
-- Both are idempotent (add column/index if not exists). This file
-- changes nothing; every statement is a SELECT.

-- 1) Columns exist. Expected: 2 rows.
select table_name, column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and ((table_name = 'payment_orders' and column_name = 'attribution')
     or (table_name = 'profiles' and column_name = 'attribution'))
 order by table_name;

-- 2) Indexes exist. Expected: 2 rows.
select indexname
  from pg_indexes
 where schemaname = 'public'
   and indexname in ('payment_orders_attribution_source_idx',
                     'profiles_attribution_source_idx')
 order by indexname;

-- 3) Attribution coverage on recent paid orders. After the batch
-- publish + one consented test purchase, paid_with_attribution must
-- be >= 1 and that row must show consent/first/last. Orders paid by
-- visitors who never consented legitimately have NULL attribution
-- (no server CAPI Purchase fires for them, by design).
select count(*) filter (where status = 'paid') as paid_orders_30d,
       count(*) filter (where status = 'paid' and attribution is not null) as paid_with_attribution,
       count(*) filter (where status = 'paid' and attribution ->> 'consent' = 'true') as paid_with_consent_flag
  from public.payment_orders
 where created_at > now() - interval '30 days';

-- 4) The exact test order (replace the id): value/currency here are
-- what the CAPI Purchase must show in Events Manager, once, deduped
-- with the browser copy of the same event_id (= this order id).
-- select id, status, amount, currency, tier, interval,
--        attribution ->> 'consent' as consent,
--        attribution -> 'first' ->> 'utm_source' as first_utm_source,
--        attribution -> 'last' ->> 'fbclid' as last_fbclid
--   from public.payment_orders where id = '<ORDER_ID>';

-- 5) Signup attribution coverage. Expected after publish: new consented
-- signups appear with first_utm_source / consent; older rows stay NULL
-- (never backfilled with invented campaigns).
select count(*) as profiles_with_attribution,
       count(*) filter (where attribution ->> 'consent' = 'true') as profiles_with_consent_flag,
       count(*) filter (where attribution -> 'first' ->> 'utm_source' is not null) as profiles_with_first_utm
  from public.profiles
 where attribution is not null;

-- 6) Duplicate-settlement sanity: one paid row per order id by
-- construction (id is the PK); this catches duplicate paid orders for
-- the same user+tier created seconds apart, which would double-count
-- Purchase in Meta/GA4 even with perfect dedup.
select user_id, tier, interval, count(*) as paid_orders,
       min(created_at) as first_at, max(created_at) as last_at
  from public.payment_orders
 where status = 'paid' and created_at > now() - interval '7 days'
 group by user_id, tier, interval
having count(*) > 1
   and max(created_at) - min(created_at) < interval '10 minutes';
-- Expected: 0 rows. Any row = investigate before ad spend.

-- 7) Consent-withdrawal sanity (added Dec 24 GO pass): explicit
-- consent=false rows must exist only if a withdrawal was recorded;
-- code treats consent=false as NO consent even when touches exist.
-- Expected: any count is explainable; CAPI must not fire for these.
select
  (select count(*) from public.payment_orders where attribution ->> 'consent' = 'false') as orders_consent_false,
  (select count(*) from public.profiles where attribution ->> 'consent' = 'false') as profiles_consent_false;
