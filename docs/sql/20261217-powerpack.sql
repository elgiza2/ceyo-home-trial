-- Powerpack tables (apply via Lovable/Supabase, review first). RLS owner-scoped.
create table if not exists public.bot_computers (bot_id uuid primary key, owner_id uuid not null, sandbox_id text, used_minutes_today int not null default 0, day_key date not null default current_date, last_used_at timestamptz);
create table if not exists public.bot_emails (bot_id uuid primary key, owner_id uuid not null, address text unique not null, created_at timestamptz not null default now());
create table if not exists public.bot_email_inbox (id uuid primary key default gen_random_uuid(), bot_id uuid not null, owner_id uuid not null, sender text, subject text, body text, message_id text unique, created_at timestamptz not null default now());
create table if not exists public.user_byok_keys (id uuid primary key default gen_random_uuid(), owner_id uuid not null, provider text not null, base_url text not null, model text, key_hint text, encrypted_key text not null, created_at timestamptz not null default now(), unique(owner_id, provider));
create table if not exists public.bot_meetings (id uuid primary key default gen_random_uuid(), bot_id uuid not null, owner_id uuid not null, provider text, url text, title text, transcript text, action_items jsonb, created_at timestamptz not null default now());
alter table public.bot_computers enable row level security;
alter table public.bot_emails enable row level security;
alter table public.bot_email_inbox enable row level security;
alter table public.user_byok_keys enable row level security;
alter table public.bot_meetings enable row level security;
-- Policies: owner_id = auth.uid() for select/insert/update/delete on each table (add per table).
-- encrypted_key: encrypt server-side with CEYO_BYOK_SECRET before insert; never return it to clients.
