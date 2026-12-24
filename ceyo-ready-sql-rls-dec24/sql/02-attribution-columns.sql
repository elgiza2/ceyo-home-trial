-- =====================================================================
-- STEP 02 — Attribution columns only (no indexes here; indexes are step
-- 09 CONCURRENTLY). Must run BEFORE step 03 so profiles_guard can pin
-- profiles.attribution (the guard only pins columns that exist when it
-- is created). Idempotent. Replaces old sql-ordered 03 + 06 (the cancel
-- columns live in step 05; do not re-run the old files).
-- =====================================================================
begin;
alter table public.payment_orders
  add column if not exists attribution jsonb;
alter table public.profiles
  add column if not exists attribution jsonb;
commit;
notify pgrst, 'reload schema';

-- VERIFY (save as 02-verify): expect exactly 2 rows.
select table_name, column_name from information_schema.columns
where table_schema = 'public' and column_name = 'attribution'
  and table_name in ('payment_orders', 'profiles')
order by 1;

-- ROLLBACK (only if abandoning attribution; loses captured data):
--   alter table public.payment_orders drop column if exists attribution;
--   alter table public.profiles drop column if exists attribution;
