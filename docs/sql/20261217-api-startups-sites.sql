-- Full separate api.ceyo.si + startups.ceyo.si sites: own registration (Supabase OTP on each domain),
-- owner-scoped keys/usage/applications. Apply in Supabase SQL editor (docs/sql, not migrations).
create table if not exists public.ceyo_startup_applications(id uuid primary key default gen_random_uuid(),user_id uuid not null,company text not null,website text,email text,building text,stage text,status text default 'submitted',created_at timestamptz default now());
alter table public.ceyo_startup_applications enable row level security;
drop policy if exists "own startup applications" on public.ceyo_startup_applications;
create policy "own startup applications" on public.ceyo_startup_applications for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "own api keys" on public.ceyo_api_keys;
create policy "own api keys" on public.ceyo_api_keys for all using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "own api usage" on public.ceyo_api_usage;
create policy "own api usage" on public.ceyo_api_usage for select using (auth.uid()=user_id);
