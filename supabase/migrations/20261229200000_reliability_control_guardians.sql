-- Ceyo Reliability Guardian + Control Center: run history, scheduler state,
-- change management. Service-role only: RLS on, no anon/authenticated policies.
create table if not exists public.reliability_guardian_runs (
  id uuid primary key default gen_random_uuid(),
  run_date date not null,
  scheduled_date date unique,
  kind text not null check (kind in ('scheduled','manual-audit')),
  status text not null default 'running' check (status in ('running','completed','failed')),
  score int,
  metrics jsonb,
  incidents jsonb,
  recoveries jsonb,
  report text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists reliability_guardian_runs_created_idx
  on public.reliability_guardian_runs (created_at desc);

create table if not exists public.reliability_guardian_state (
  id int primary key check (id = 1),
  paused boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.reliability_guardian_state (id, paused) values (1, false)
  on conflict (id) do nothing;

create table if not exists public.control_center_runs (
  id uuid primary key default gen_random_uuid(),
  run_date date not null,
  scheduled_date date,
  module text not null,
  kind text not null check (kind in ('scheduled','manual')),
  status text not null default 'running' check (status in ('running','completed','failed')),
  score int,
  modules jsonb,
  alerts jsonb,
  report text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (scheduled_date, module)
);
create index if not exists control_center_runs_created_idx
  on public.control_center_runs (created_at desc);

create table if not exists public.control_center_state (
  id int primary key check (id = 1),
  paused boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.control_center_state (id, paused) values (1, false)
  on conflict (id) do nothing;

create table if not exists public.control_center_changes (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null,
  detail text not null,
  approval_status text not null default 'not-required',
  created_at timestamptz not null default now()
);
create index if not exists control_center_changes_created_idx
  on public.control_center_changes (created_at desc);

alter table public.reliability_guardian_runs enable row level security;
alter table public.reliability_guardian_state enable row level security;
alter table public.control_center_runs enable row level security;
alter table public.control_center_state enable row level security;
alter table public.control_center_changes enable row level security;
revoke all on public.reliability_guardian_runs from anon, authenticated;
revoke all on public.reliability_guardian_state from anon, authenticated;
revoke all on public.control_center_runs from anon, authenticated;
revoke all on public.control_center_state from anon, authenticated;
revoke all on public.control_center_changes from anon, authenticated;
