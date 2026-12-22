-- 2026-12-22 — Campaign attribution on orders + self-serve cancellation.
-- STATUS: NOT APPLIED LIVE. Operator applies via Lovable/Supabase (schema
-- is Lovable-managed; do not add this to supabase/migrations by hand).
-- Until applied:
--   * /api/billing persistOrderAttribution() is a silent no-op.
--   * cancel_subscription reports recorded:false and the settings UI
--     shows the email fallback instead of claiming a recorded cancel.
-- No prices, limits or entitlements change here.

-- First/last-touch UTM + click IDs captured after analytics consent,
-- sanitized server-side (src/lib/analytics/attribution.ts). Shape:
-- {"first": {"utm_source": "...", "gclid": "...", "at": "...",
--            "landing_path": "/pricing"},
--  "last":  { ... same ... }}
alter table public.payment_orders
  add column if not exists attribution jsonb;

create index if not exists payment_orders_attribution_source_idx
  on public.payment_orders ((attribution -> 'first' ->> 'utm_source'))
  where attribution is not null;

-- Cancel-at-period-end recorded by the signed-in owner through
-- /api/billing action=cancel_subscription. The paid period itself is
-- untouched: plan resolution already keys off current_period_end, so a
-- cancelled subscription simply stops renewing when the period ends.
alter table public.subscriptions
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists cancelled_at timestamptz;

-- VERIFY (read-only, after applying):
--   select column_name from information_schema.columns
--    where table_schema = 'public'
--      and ((table_name = 'payment_orders' and column_name = 'attribution')
--        or (table_name = 'subscriptions'
--            and column_name in ('cancel_at_period_end', 'cancelled_at')));
-- Expected: 3 rows.
--
-- ROLLBACK:
--   drop index if exists public.payment_orders_attribution_source_idx;
--   alter table public.payment_orders drop column if exists attribution;
--   alter table public.subscriptions
--     drop column if exists cancel_at_period_end,
--     drop column if exists cancelled_at;
