create table if not exists public.ceyo_api_keys(id uuid primary key default gen_random_uuid(),user_id uuid not null,key_hash text unique not null,name text,plan text default 'plus',revoked_at timestamptz,last_used_at timestamptz,created_at timestamptz default now());
create table if not exists public.ceyo_api_usage(id uuid primary key default gen_random_uuid(),api_key_id uuid,user_id uuid,kind text,model text,ok boolean,created_at timestamptz default now());
create table if not exists public.ceyo_api_jobs(id uuid primary key default gen_random_uuid(),user_id uuid,api_key_id uuid,kind text,prompt text,status text default 'queued',result_url text,error text,created_at timestamptz default now());
alter table public.ceyo_api_keys enable row level security;
alter table public.ceyo_api_usage enable row level security;
alter table public.ceyo_api_jobs enable row level security;
-- service-role only: no public policies
