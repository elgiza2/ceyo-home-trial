-- Ceyo Telegram contest: referral links, account linking, points, leaderboard.
create table if not exists public.contest_participants (
  user_id uuid primary key,
  telegram_id bigint unique,
  telegram_username text,
  referral_code text unique not null,
  created_at timestamptz not null default now()
);
create table if not exists public.contest_referrals (
  referred_user_id uuid primary key,
  referrer_user_id uuid not null references public.contest_participants(user_id),
  code text not null,
  signed_up_at timestamptz not null default now(),
  first_task_at timestamptz,
  plus_at timestamptz,
  flagged boolean not null default false,
  check (referred_user_id <> referrer_user_id)
);
create index if not exists contest_referrals_referrer_idx on public.contest_referrals(referrer_user_id);
alter table public.contest_participants enable row level security;
alter table public.contest_referrals enable row level security;
-- service-role only (no anon/authenticated policies)
