-- Ceyo Security Guardian: daily audit history + scheduler state.
-- Service-role only: RLS on, no anon/authenticated policies.
create table if not exists public.security_guardian_runs (
  id uuid primary key default gen_random_uuid(),
  run_date date not null,
  scheduled_date date unique,
  kind text not null check (kind in ('scheduled','manual-audit','manual-remediation')),
  status text not null default 'running' check (status in ('running','completed','failed')),
  score int,
  metrics jsonb,
  findings jsonb,
  fixes jsonb,
  report text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists security_guardian_runs_created_idx
  on public.security_guardian_runs (created_at desc);

create table if not exists public.security_guardian_state (
  id int primary key check (id = 1),
  paused boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.security_guardian_state (id, paused) values (1, false)
  on conflict (id) do nothing;

alter table public.security_guardian_runs enable row level security;
alter table public.security_guardian_state enable row level security;
revoke all on public.security_guardian_runs from anon, authenticated;
revoke all on public.security_guardian_state from anon, authenticated;
