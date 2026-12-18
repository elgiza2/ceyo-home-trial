-- Ceyo API tables (api.ceyo.si gateway + developers console + Shodi
-- internal key mint). Root cause Dec 18 2026: this DDL lived only in
-- docs/sql/20261217-ceyo-api.sql ("apply in SQL editor, not
-- migrations") and was never applied to Ceyo Supabase project
-- kcrssdgsefhpzoidlhhm, so PostgREST returned PGRST205 and the mint
-- failed 503 internal_key_unavailable_PGRST205. Idempotent: safe to
-- re-run, creates nothing if the tables already exist, touches no
-- existing rows/keys.
create table if not exists public.ceyo_api_keys(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  key_hash text unique not null,
  name text,
  plan text default 'plus',
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz default now()
);
create table if not exists public.ceyo_api_usage(
  id uuid primary key default gen_random_uuid(),
  api_key_id uuid,
  user_id uuid,
  kind text,
  model text,
  ok boolean,
  created_at timestamptz default now()
);
create table if not exists public.ceyo_api_jobs(
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  api_key_id uuid,
  kind text,
  prompt text,
  status text default 'queued',
  result_url text,
  error text,
  created_at timestamptz default now()
);
alter table public.ceyo_api_keys enable row level security;
alter table public.ceyo_api_usage enable row level security;
alter table public.ceyo_api_jobs enable row level security;
-- Console (developers.tsx) reads/creates/revokes only own keys;
-- gateway + mint use service role (bypasses RLS).
drop policy if exists "own api keys" on public.ceyo_api_keys;
create policy "own api keys" on public.ceyo_api_keys
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own api usage" on public.ceyo_api_usage;
create policy "own api usage" on public.ceyo_api_usage
  for select using (auth.uid() = user_id);
grant select, insert, update, delete on public.ceyo_api_keys to authenticated;
grant select on public.ceyo_api_usage to authenticated;
grant all on public.ceyo_api_keys, public.ceyo_api_usage, public.ceyo_api_jobs to service_role;
notify pgrst, 'reload schema';
