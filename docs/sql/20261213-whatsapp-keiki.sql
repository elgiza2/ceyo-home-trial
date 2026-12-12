-- WhatsApp via Keiki (+1 217-210-5159): phone -> Ceyo account mapping.
-- Apply manually in Supabase SQL editor (project kcrssdgsefhpzoidlhhm).
-- Pending rows hold only a SHA-256 hash of the single-use link code.
create table if not exists public.whatsapp_links (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  user_id uuid references auth.users(id) on delete cascade,
  bot_id uuid references public.bots(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','linked')),
  code_hash text,
  expires_at timestamptz,
  linked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One linked account per phone; pending codes unique by hash.
create unique index if not exists whatsapp_links_phone_linked_idx
  on public.whatsapp_links (phone) where status = 'linked';
create unique index if not exists whatsapp_links_code_hash_idx
  on public.whatsapp_links (code_hash) where code_hash is not null;
create index if not exists whatsapp_links_user_idx on public.whatsapp_links (user_id);
-- Service-role only: RLS on, no policies (anon/authenticated get nothing;
-- the link page confirms through an authenticated server function).
alter table public.whatsapp_links enable row level security;
-- Verify: expect rowsecurity = true.
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename = 'whatsapp_links';
