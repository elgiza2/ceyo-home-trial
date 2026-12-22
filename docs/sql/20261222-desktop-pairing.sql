-- Ceyo Desktop (Agent Computer) pairing + command queue (Dec 22, 2026).
-- Schema for src/lib/ceyo/desktop.server.ts — until this is applied in
-- Supabase, computer.ceyo.si pairing returns "not set up on the server".
-- NOT applied by committing this file. Apply in the Supabase SQL editor
-- (service role), then verify with one real pairing from the desktop app.
-- Service-role only: RLS on, no anon/authenticated policies (the server
-- uses the service-role client; codes/tokens are sha256 hashes only).
create table if not exists public.desktop_pairing_codes (
  code_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.desktop_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Computer',
  os text,
  agent_version text,
  token_hash text not null unique,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.desktop_commands (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.desktop_devices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  command text not null,
  args jsonb not null default '{}'::jsonb,
  status text not null default 'queued'
    check (status in ('queued','sent','done','error','denied')),
  result jsonb,
  error text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists desktop_pairing_codes_user_idx
  on public.desktop_pairing_codes(user_id, used_at, expires_at);
create index if not exists desktop_devices_user_idx
  on public.desktop_devices(user_id, last_seen_at desc);
create index if not exists desktop_commands_device_idx
  on public.desktop_commands(device_id, status, created_at);
alter table public.desktop_pairing_codes enable row level security;
alter table public.desktop_devices enable row level security;
alter table public.desktop_commands enable row level security;
revoke all on public.desktop_pairing_codes, public.desktop_devices,
  public.desktop_commands from anon, authenticated;
-- verify: select count(*) from public.desktop_devices;
