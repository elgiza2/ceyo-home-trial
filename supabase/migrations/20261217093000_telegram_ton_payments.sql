-- Telegram Mini App TON payments only. Service-role access only (RLS on, no policies).
create table if not exists public.telegram_ton_quotes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tier text not null check (tier in ('plus','pro','ultra')),
  interval text not null check (interval in ('monthly','yearly')),
  usd_amount numeric not null check (usd_amount > 0),
  ton_usd_rate numeric not null check (ton_usd_rate > 0),
  amount_nano bigint not null check (amount_nano > 0),
  destination text not null,
  comment text not null unique,
  status text not null default 'pending' check (status in ('pending','paid','expired')),
  tx_hash text unique,
  sender_address text,
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists telegram_ton_quotes_user_idx on public.telegram_ton_quotes(user_id, created_at desc);
alter table public.telegram_ton_quotes enable row level security;

create table if not exists public.telegram_wallet_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  address text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.telegram_wallet_links enable row level security;
