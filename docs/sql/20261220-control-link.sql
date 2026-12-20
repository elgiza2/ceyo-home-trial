-- Ceyo Control phone linking + command queue (Dec 20, 2026).
-- Service-role only: RLS on, no anon/authenticated policies.
create table if not exists public.control_pairings (
  code_hash text primary key,
  secret_hash text not null,
  device_name text,
  approved_user_id uuid references auth.users(id) on delete cascade,
  approved_at timestamptz,
  claimed_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists public.control_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Android phone',
  token_hash text not null unique,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.control_commands (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.control_devices(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  command text not null,
  args jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','sent','done','error','denied')),
  result jsonb,
  error text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists control_devices_user_idx on public.control_devices(user_id, last_seen_at desc);
create index if not exists control_commands_device_idx on public.control_commands(device_id, status, created_at);
alter table public.control_pairings enable row level security;
alter table public.control_devices enable row level security;
alter table public.control_commands enable row level security;
revoke all on public.control_pairings, public.control_devices, public.control_commands from anon, authenticated;
-- verify: select count(*) from public.control_devices;
