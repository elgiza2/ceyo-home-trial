-- ============================================================================
-- Ceyo schema completeness (2026-12-22)
-- STATUS: NOT APPLIED LIVE. Nothing in this file has been run against the
-- live database by its author.
-- APPLY PATH: Lovable / the operator only. Do NOT copy this into
-- supabase/migrations/ or drizzle/ by hand (AGENTS.md: Lovable manages the
-- database). The operator pastes/applies it through Lovable or the Supabase
-- SQL editor and Lovable records the resulting schema change.
-- DO NOT apply supabase/migrations/20261208015100_free_daily_tier_pricing_PLACEHOLDER_LIMITS.sql
-- as-is: its limits are placeholders (999999) and its trial semantics are stale.
-- PRICES/LIMITS: unchanged by this file. Daily token limits stay whatever
-- docs/sql/20261219-premium-free-limit-fix.sql sets (free floor 500k);
-- apply that file AFTER 20261213-paid-daily-limit-fix.sql and never apply
-- 20261219-free-daily-limit-500k.sql after it (see audit apply order).
-- SAFETY MODEL:
--   * create-if-absent everywhere: existing live tables/functions win and are
--     never replaced by the reconstructions below.
--   * no data updates, no deletes, no drops in this file.
--   * unique indexes are skipped (with a NOTICE) when duplicate rows exist;
--     nothing is deduped automatically.
--   * foreign keys are added NOT VALID; validate later after orphan review.
--   * RLS is enabled and owner/member policies are added only if absent.
--     NOTE: adding a narrow policy does NOT narrow a wider live permissive
--     policy (policies OR together). The verify file lists every live policy
--     so the operator can drop over-wide ones deliberately.
--   * wallet_operations is left completely untouched (live-only wallet).
-- One transaction: a single drift error rolls everything back instead of
-- half-applying. If that happens, fix the named drift or split by section
-- in the same order; do not reorder sections.
-- Coverage: 143 tables (60 from types.ts + 83 code/docs tables),
-- 53 reconstructed RPCs + vault credential RPCs, 5 storage buckets.
-- Full inventory, gaps and apply order: 20261222-schema-completeness-audit.md
-- Read-only checks before/after:       20261222-schema-completeness-verify.sql
-- ============================================================================
begin;
set local lock_timeout = '10s';
set local statement_timeout = '120s';

-- ===== 1. helpers / enum / signup trigger ===================================

-- update_updated_at_column is referenced by repo migrations but defined nowhere in repo.
do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='update_updated_at_column') then
    execute $fn$
      create function public.update_updated_at_column() returns trigger
      language plpgsql as $body$ begin new.updated_at := now(); return new; end $body$
    $fn$;
  end if;
end $$;
-- app_role enum (types.ts) if absent
do $$ begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
                 where n.nspname='public' and t.typname='app_role') then
    create type public.app_role as enum ('admin','user');
  end if;
end $$;
-- auth signup -> profile trigger, only if no such trigger exists (live one wins).
do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='handle_new_user') then
    execute $fn$
      create function public.handle_new_user() returns trigger
      language plpgsql security definer set search_path = public as $body$
      begin
        insert into public.profiles (id, display_name)
        values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email,''),'@',1)))
        on conflict (id) do nothing;
        return new;
      end $body$
    $fn$;
  end if;
  if to_regclass('auth.users') is not null
     and not exists (select 1 from pg_trigger where tgname='on_auth_user_created') then
    execute 'create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user()';
  end if;
exception when others then raise notice 'SKIPPED signup trigger: %', sqlerrm;
end $$;

-- ===== 2. core tables from src/integrations/supabase/types.ts (60) ==========
create table if not exists public.agent_action_requests (
  account_id text not null,
  arguments jsonb default '{}'::jsonb,
  conversation_id uuid not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  result jsonb,
  status text,
  tool_slug text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_artifacts (
  bot_id uuid,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  mime text not null,
  name text not null,
  size_bytes bigint default 0 not null,
  storage_path text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_browser_contexts (
  bot_id uuid not null,
  browser_use_profile_id text,
  context_id text,
  created_at timestamptz default now(),
  hyperbrowser_profile_id text,
  hyperbrowser_profiles jsonb default '{}'::jsonb,
  id uuid default gen_random_uuid() not null,
  lease_token text,
  lease_until timestamptz,
  project_id text,
  session_connect_url text,
  session_expires_at timestamptz,
  session_id text,
  session_key_id text,
  session_live_url text,
  session_provider text,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_calls (
  bot_id uuid,
  conversation_id uuid,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  kind text,
  reason text,
  ring_at timestamptz,
  status text default 'ringing',
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_documents (
  bot_id uuid,
  content text not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  mime text not null,
  name text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_jobs (
  bot_id uuid,
  conversation_id uuid not null,
  created_at timestamptz default now(),
  cursor_at timestamptz,
  error text,
  event_id text,
  goal text not null,
  id uuid default gen_random_uuid() not null,
  result text,
  status text default 'queued',
  system_prompt text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_memories (
  bot_id uuid,
  content text not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  kind text default 'fact',
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_routine_runs (
  created_at timestamptz default now(),
  error text,
  id uuid default gen_random_uuid() not null,
  result text,
  routine_id uuid not null,
  scheduled_at timestamptz not null,
  status text,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_routines (
  active boolean default true,
  conversation_id uuid not null,
  created_at timestamptz default now(),
  goal text not null,
  id uuid default gen_random_uuid() not null,
  interval_hours numeric not null,
  interval_minutes integer,
  last_error text,
  last_result text,
  lease_until timestamptz,
  next_run_at timestamptz not null,
  schedule_anchor_at timestamptz,
  title text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.agent_sandboxes (
  access_token text,
  conversation_id uuid not null,
  created_at timestamptz default now(),
  domain text,
  sandbox_id text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (conversation_id)
);

create table if not exists public.agent_trials (
  ends_at timestamptz,
  started_at timestamptz,
  user_id uuid not null,
  primary key (user_id)
);

create table if not exists public.agent_usage_balances (
  allowance_usd numeric,
  created_at timestamptz default now(),
  spent_usd numeric,
  updated_at timestamptz default now(),
  usage_day date default (now() at time zone 'utc')::date not null,
  user_id uuid not null,
  primary key (user_id, usage_day)
);

create table if not exists public.agent_usage_operations (
  amount_usd numeric not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  operation_key text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.bot_group_members (
  bot_id uuid not null,
  created_at timestamptz default now(),
  group_id uuid not null,
  position integer default 0,
  primary key (group_id, bot_id)
);

create table if not exists public.bot_groups (
  avatar_url text,
  category text default 'general',
  coordinator_id uuid,
  created_at timestamptz default now(),
  description text,
  id uuid default gen_random_uuid() not null,
  name text not null,
  owner_id uuid not null,
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.bot_phone_agents (
  bot_id uuid not null,
  config_hash text,
  telnyx_assistant_id text not null,
  texml_app_id text,
  updated_at timestamptz default now(),
  primary key (bot_id)
);

create table if not exists public.bot_skills (
  bot_id uuid not null,
  created_at timestamptz default now(),
  description text,
  enabled boolean default true,
  id uuid default gen_random_uuid() not null,
  instructions text,
  name text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.bots (
  category text,
  created_at timestamptz default now(),
  description text,
  id uuid default gen_random_uuid() not null,
  instructions text,
  is_public boolean default false,
  look jsonb default '{}'::jsonb,
  model text,
  name text not null,
  owner_id uuid not null,
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.card_billing (
  card_agreement_id text,
  card_masked text,
  card_token text,
  check_order_id text,
  created_at timestamptz default now(),
  failures integer default 0,
  interval text not null,
  last_error text,
  next_charge_at timestamptz,
  status text default 'active',
  tier text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (user_id)
);

create table if not exists public.channel_deliveries (
  created_at timestamptz default now(),
  event_id text not null,
  id uuid default gen_random_uuid() not null,
  identity_id uuid,
  platform text not null,
  status text default 'pending',
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.channel_identities (
  bot_id uuid not null,
  conversation_id uuid,
  created_at timestamptz default now(),
  external_user_id text not null,
  id uuid default gen_random_uuid() not null,
  platform text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.channel_pairings (
  bot_id uuid not null,
  created_at timestamptz default now(),
  expires_at timestamptz not null,
  id uuid default gen_random_uuid() not null,
  platform text not null,
  token_hash text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.content_reports (
  bot_id uuid,
  content_excerpt text,
  content_type text,
  created_at timestamptz default now(),
  details text,
  id uuid default gen_random_uuid() not null,
  message_id uuid,
  reason text not null,
  session_id text,
  status text default 'open',
  updated_at timestamptz default now(),
  user_id uuid,
  primary key (id)
);

create table if not exists public.conversations (
  bot_id uuid,
  created_at timestamptz default now(),
  group_id uuid,
  id uuid default gen_random_uuid() not null,
  is_hidden boolean default false,
  stop_requested_at timestamptz,
  title text,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.free_video_call_daily_usage (
  call_day date default (now() at time zone 'utc')::date not null,
  created_at timestamptz default now(),
  user_id uuid not null,
  primary key (user_id, call_day)
);

create table if not exists public.gift_cards (
  code text not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  interval text not null,
  order_id text not null,
  purchaser_id uuid not null,
  redeemed_at timestamptz,
  redeemed_by uuid,
  status text default 'pending',
  tier text not null,
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.messages (
  bot_id uuid,
  content text default '',
  conversation_id uuid not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  metadata jsonb default '{}'::jsonb,
  role text,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.native_push_tokens (
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  package text,
  token text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.native_voice_devices (
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  last_used_at timestamptz,
  secret_hash text not null,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.payment_orders (
  amount numeric not null,
  checkout_ref text,
  created_at timestamptz default now(),
  currency text not null,
  discount_percent integer default 0,
  id text not null,
  interval text not null,
  method text,
  provider text not null,
  provider_ref text,
  purpose text default 'subscription',
  status text default 'pending',
  tier text not null,
  updated_at timestamptz default now(),
  usd_amount numeric,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.people_blocks (
  blocked_id uuid not null,
  blocker_id uuid not null,
  created_at timestamptz default now(),
  primary key (blocker_id, blocked_id)
);

create table if not exists public.people_group_invites (
  created_at timestamptz default now(),
  created_by uuid not null,
  thread_id uuid not null,
  token text,
  updated_at timestamptz default now(),
  primary key (thread_id)
);

create table if not exists public.people_group_join_requests (
  created_at timestamptz default now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  status text default 'pending',
  thread_id uuid not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (thread_id, user_id)
);

create table if not exists public.people_messages (
  bot_id uuid,
  content text not null,
  created_at timestamptz default now(),
  deleted_at timestamptz,
  edited_at timestamptz,
  id uuid default gen_random_uuid() not null,
  sender_id uuid,
  thread_id uuid not null,
  primary key (id)
);

create table if not exists public.people_reactions (
  created_at timestamptz default now(),
  emoji text not null,
  message_id uuid not null,
  thread_id uuid not null,
  user_id uuid not null,
  primary key (message_id, user_id)
);

create table if not exists public.people_thread_bots (
  added_by uuid not null,
  bot_id uuid not null,
  created_at timestamptz default now(),
  thread_id uuid not null,
  primary key (thread_id, bot_id)
);

create table if not exists public.people_thread_members (
  joined_at timestamptz default now(),
  last_read_at timestamptz default now(),
  role text default 'member',
  thread_id uuid not null,
  user_id uuid not null,
  primary key (thread_id, user_id)
);

create table if not exists public.people_threads (
  add_members_locked boolean default false,
  avatar_url text,
  created_at timestamptz default now(),
  created_by uuid not null,
  description text default '',
  direct_key text,
  id uuid default gen_random_uuid() not null,
  join_requires_approval boolean default false,
  kind text default 'group',
  name text,
  updated_at timestamptz default now(),
  username text,
  primary key (id)
);

create table if not exists public.phone_calls (
  agent_number text,
  agentphone_call_id text,
  bot_id uuid,
  call_control_id text,
  conversation_id uuid,
  counterpart text not null,
  created_at timestamptz default now(),
  direction text not null,
  duration_sec integer default 0,
  ended_at timestamptz,
  error text,
  id uuid default gen_random_uuid() not null,
  purpose text,
  status text,
  summary text,
  telnyx_conversation_id text,
  transcript jsonb default '{}'::jsonb,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.phone_numbers (
  assigned_at timestamptz,
  bot_id uuid,
  created_at timestamptz default now(),
  e164 text not null,
  id uuid default gen_random_uuid() not null,
  owner_id uuid,
  telnyx_number_id text not null,
  primary key (id)
);

create table if not exists public.platform_app_api_keys (
  app_id uuid not null,
  created_at timestamptz default now(),
  created_by uuid,
  id uuid default gen_random_uuid() not null,
  key_hash text not null,
  last_four text not null,
  last_used_at timestamptz,
  monthly_request_limit integer,
  name text,
  prefix text not null,
  rate_limit_rpm integer default 0,
  revoked_at timestamptz,
  status text default 'active',
  primary key (id)
);

create table if not exists public.platform_apps (
  client_id text not null,
  client_secret_hash text,
  client_secret_prefix text,
  client_type text default 'confidential',
  created_at timestamptz default now(),
  description text,
  homepage_url text,
  id uuid default gen_random_uuid() not null,
  logo_url text,
  name text not null,
  owner_user_id uuid not null,
  redirect_uris text[] default '{}'::text[],
  scopes text[] default '{}'::text[],
  status text default 'active',
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.platform_audit_events (
  actor_user_id uuid,
  app_id uuid,
  created_at timestamptz default now(),
  event text not null,
  id uuid default gen_random_uuid() not null,
  metadata jsonb default '{}'::jsonb,
  primary key (id)
);

create table if not exists public.platform_oauth_codes (
  app_id uuid not null,
  code_challenge text not null,
  code_challenge_method text default 'S256',
  code_hash text not null,
  created_at timestamptz default now(),
  expires_at timestamptz not null,
  id uuid default gen_random_uuid() not null,
  redirect_uri text not null,
  scopes text[] default '{}'::text[] not null,
  used_at timestamptz,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.platform_oauth_tokens (
  access_expires_at timestamptz not null,
  access_token_hash text not null,
  app_id uuid not null,
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  refresh_expires_at timestamptz,
  refresh_token_hash text,
  revoked_at timestamptz,
  revoked_reason text,
  scopes text[] default '{}'::text[] not null,
  token_family_id uuid,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.platform_rate_windows (
  api_key_id uuid not null,
  hit_count integer default 0,
  window_start timestamptz not null,
  window_type text not null,
  primary key (api_key_id, window_type, window_start)
);

create table if not exists public.platform_usage_logs (
  api_key_id uuid,
  app_id uuid,
  created_at timestamptz default now(),
  endpoint text not null,
  http_status integer,
  id uuid default gen_random_uuid() not null,
  input_tokens integer default 0,
  model text,
  operation_key text,
  output_tokens integer default 0,
  status text,
  user_id uuid,
  primary key (id)
);

create table if not exists public.profiles (
  age integer,
  avatar_url text,
  created_at timestamptz default now(),
  display_name text,
  group_invites text default 'everyone',
  id uuid not null,
  language text default 'en',
  onboarding_completed boolean default false,
  phone_e164 text,
  primary_bot_id uuid,
  referred_by uuid,
  updated_at timestamptz default now(),
  user_type text,
  username text,
  primary key (id)
);

create table if not exists public.provider_api_keys (
  api_key text not null,
  cooldown_until timestamptz,
  created_at timestamptz default now(),
  failure_count integer default 0,
  id uuid default gen_random_uuid() not null,
  last_error text,
  last_used_at timestamptz,
  provider text not null,
  status text default 'active',
  primary key (id)
);

create table if not exists public.referral_events (
  amount numeric,
  code text not null,
  created_at timestamptz default now(),
  currency text,
  event text not null,
  id uuid default gen_random_uuid() not null,
  order_id text,
  usd_amount numeric,
  user_id uuid,
  primary key (id)
);

create table if not exists public.referral_marketers (
  code text not null,
  created_at timestamptz default now(),
  owner_id uuid,
  share_percent numeric,
  telegram_username text,
  primary key (code)
);

create table if not exists public.subscriptions (
  created_at timestamptz default now(),
  current_period_end timestamptz not null,
  interval text not null,
  last_order_id text,
  plan text not null,
  provider text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (user_id)
);

create table if not exists public.telegram_inbox (
  chat_id bigint,
  chat_title text,
  created_at timestamptz default now(),
  doc_id uuid not null,
  from_name text,
  id uuid default gen_random_uuid() not null,
  kind text not null,
  outgoing boolean default false,
  text text,
  update_id bigint not null,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.telegram_operators (
  chat_id bigint,
  created_at timestamptz default now(),
  marketer_code text,
  role text default 'operator' not null,
  username text not null,
  primary key (username)
);

create table if not exists public.telephony_settings (
  key text not null,
  updated_at timestamptz default now(),
  value text not null,
  primary key (key)
);

create table if not exists public.trial_token_usage (
  tokens integer default 0,
  updated_at timestamptz default now(),
  usage_day date default (now() at time zone 'utc')::date not null,
  user_id uuid not null,
  primary key (user_id, usage_day)
);

create table if not exists public.user_roles (
  id uuid default gen_random_uuid() not null,
  role public.app_role not null,
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.user_settings (
  created_at timestamptz default now(),
  language text default 'en',
  notifications jsonb default '{}'::jsonb,
  theme text default 'system',
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (user_id)
);

create table if not exists public.vault_items (
  ai_usage text,
  created_at timestamptz default now(),
  detail text,
  expiry text,
  holder text,
  id text not null,
  kind text not null,
  title text not null,
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);

create table if not exists public.wallet_operations (
  created_at timestamptz default now(),
  id uuid default gen_random_uuid() not null,
  operation_key text not null,
  request_hash text not null,
  result jsonb,
  status text default 'pending',
  updated_at timestamptz default now(),
  user_id uuid not null,
  primary key (id)
);
-- ===== 3. code/docs tables missing from types.ts (create-if-absent) =========
create table if not exists public.abliteration_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  api_key text,
  label text,
  status text default 'active',
  priority integer default 0,
  failure_count integer default 0,
  success_count integer default 0,
  cooldown_until timestamptz,
  last_used_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_browser_tasks (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  bot_id uuid,
  conversation_id uuid,
  title text default '',
  host text default '',
  status text default 'running',
  last_action text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_browser_usage (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  bot_id uuid,
  provider text,
  started_at timestamptz default now(),
  ended_at timestamptz,
  minutes numeric,
  lease_token text,
  lease_until timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_job_effects (
  id uuid default gen_random_uuid() not null,
  job_id uuid,
  fingerprint text,
  tool_name text,
  status text default 'started',
  result text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_memory (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  domain text default 'general',
  key text,
  value text,
  content text,
  kind text,
  confidence numeric,
  last_used_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_plans (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  bot_id uuid,
  conversation_id uuid,
  steps jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_prompt_config (
  id integer not null,
  extra_prompt text,
  version integer default 1,
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_schedules (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  title text,
  prompt text,
  cron text,
  timezone text,
  active boolean default true,
  next_run_at timestamptz,
  last_run_at timestamptz,
  last_status text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_tool_invocations (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  tool_key text,
  input jsonb default '{}'::jsonb,
  output jsonb,
  raw jsonb,
  status text,
  error text,
  duration_ms integer,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.agent_tools_registry (
  tool_key text not null,
  category text,
  description text,
  edge_function text,
  input_schema jsonb default '{}'::jsonb,
  is_active boolean default true,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (tool_key)
);

create table if not exists public.agentsky_free_video_usage (
  user_id uuid not null,
  usage_day date default (now() at time zone 'utc')::date not null,
  count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (user_id, usage_day)
);

create table if not exists public.agentsky_keys (
  id uuid default gen_random_uuid() not null,
  key_value text,
  active boolean default true,
  last_used_at timestamptz,
  last_error text,
  failure_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.ai_personalization (
  user_id uuid not null,
  about text,
  call_name text,
  profession text,
  custom_instructions text,
  language_style text,
  ai_traits jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (user_id)
);

create table if not exists public.alibaba_video_models (
  id uuid default gen_random_uuid() not null,
  slug text,
  display_name text,
  name text,
  provider text,
  description text,
  unit_cost_usd numeric,
  credits numeric,
  is_active boolean default true,
  supports_image_editing boolean default false,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.api_keys (
  id uuid default gen_random_uuid() not null,
  service text,
  api_key text,
  is_active boolean default true,
  status text default 'active',
  last_used_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.api_rate_limits (
  user_id uuid not null,
  endpoint text not null,
  window_start timestamptz not null,
  count integer default 0,
  primary key (user_id, endpoint, window_start)
);

create table if not exists public.app_cron_secrets (
  name text not null,
  value text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (name)
);

create table if not exists public.app_kv (
  id uuid default gen_random_uuid() not null,
  project_id text,
  user_id uuid,
  key text,
  value jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.billing_catalog (
  id text not null,
  sku text,
  plan text,
  tier text,
  interval text,
  credits numeric,
  amount numeric,
  currency text,
  egp_price numeric,
  usd_price numeric,
  active boolean default true,
  raw jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.bot_group_memories (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  group_id uuid,
  content text,
  source_bot_id uuid,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.brave_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  api_key text,
  label text,
  status text default 'active',
  priority integer default 0,
  failure_count integer default 0,
  success_count integer default 0,
  cooldown_until timestamptz,
  last_used_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.browser_use_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  api_key text,
  label text,
  status text default 'active',
  priority integer default 0,
  failure_count integer default 0,
  success_count integer default 0,
  cooldown_until timestamptz,
  last_used_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.ceyo_api_jobs (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  api_key_id uuid,
  kind text,
  prompt text,
  status text default 'queued',
  result_url text,
  error text,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.ceyo_api_keys (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  key_hash text,
  name text,
  plan text default 'free',
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.ceyo_api_usage (
  id uuid default gen_random_uuid() not null,
  api_key_id uuid,
  user_id uuid,
  kind text,
  model text,
  ok boolean,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.ceyo_startup_applications (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  company text,
  website text,
  email text,
  building text,
  stage text,
  status text default 'submitted',
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.computer_events (
  id uuid default gen_random_uuid() not null,
  task_id uuid,
  user_id uuid,
  title text,
  detail text,
  status text,
  result_text text,
  files jsonb default '[]'::jsonb,
  url text,
  error text,
  provider_task_id text,
  key_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.computer_memory (
  user_id uuid not null,
  conversation_id uuid not null,
  summary text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (user_id, conversation_id)
);

create table if not exists public.computer_tasks (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  conversation_id uuid,
  message_id uuid,
  title text,
  detail text,
  status text default 'queued',
  provider_task_id text,
  provider_session_id text,
  provider_key_ref text,
  key_id text,
  result_text text,
  files jsonb default '[]'::jsonb,
  url text,
  error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.contest_participants (
  user_id uuid not null,
  telegram_id bigint,
  telegram_username text,
  referral_code text,
  created_at timestamptz default now(),
  primary key (user_id)
);

create table if not exists public.contest_referrals (
  referred_user_id uuid not null,
  referrer_user_id uuid,
  code text,
  signed_up_at timestamptz default now(),
  first_task_at timestamptz,
  plus_at timestamptz,
  flagged boolean default false,
  primary key (referred_user_id)
);

create table if not exists public.control_commands (
  id uuid default gen_random_uuid() not null,
  device_id uuid,
  user_id uuid,
  command text,
  args jsonb default '{}'::jsonb,
  status text default 'queued',
  result jsonb,
  error text,
  completed_at timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.control_devices (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text default 'Android phone',
  token_hash text,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.control_pairings (
  code_hash text not null,
  secret_hash text,
  device_name text,
  approved_user_id uuid,
  approved_at timestamptz,
  claimed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz default now(),
  primary key (code_hash)
);

create table if not exists public.credit_transactions (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  amount numeric,
  action_type text,
  description text,
  operation_key text,
  refunded_at timestamptz,
  balance_after numeric,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.desktop_commands (
  id uuid default gen_random_uuid() not null,
  device_id uuid,
  user_id uuid,
  command text,
  args jsonb default '{}'::jsonb,
  status text default 'queued',
  result jsonb,
  error text,
  completed_at timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.desktop_devices (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text default 'Computer',
  os text,
  agent_version text,
  token_hash text,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.desktop_pairing_codes (
  code_hash text not null,
  user_id uuid,
  expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz default now(),
  primary key (code_hash)
);

create table if not exists public.dev_deploys (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  project_id uuid,
  run_id uuid,
  commit text,
  deployment_id text,
  url text,
  screenshot_url text,
  status text,
  error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.dev_events (
  id uuid default gen_random_uuid() not null,
  run_id uuid,
  user_id uuid,
  type text,
  title text,
  payload jsonb,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.dev_projects (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text,
  template text,
  repo_id text,
  github_repo text,
  github_url text,
  head_commit text,
  vm_id text,
  preview_url text,
  deploy_url text,
  deployed_commit text,
  status text default 'active',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.dev_runs (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  project_id uuid,
  conversation_id uuid,
  message_id uuid,
  intent text,
  prompt text,
  status text default 'queued',
  allow_deploy boolean default false,
  vm_id text,
  error text,
  metadata jsonb,
  last_heartbeat_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.dev_tasks (
  id uuid default gen_random_uuid() not null,
  run_id uuid,
  user_id uuid,
  position integer default 0,
  title text,
  status text default 'pending',
  result text,
  error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.dodo_orders (
  id text not null,
  user_id uuid,
  order_id text,
  dodo_payment_id text,
  dodo_subscription_id text,
  product_id text,
  plan text,
  plan_key text,
  credits numeric,
  amount numeric,
  currency text,
  status text,
  event_type text,
  trial_ends_at timestamptz,
  raw jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.dodo_products (
  id text not null,
  product_id text,
  plan text,
  plan_key text,
  interval text,
  credits numeric,
  amount numeric,
  currency text,
  active boolean default true,
  raw jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.freestyle_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  api_key text,
  label text,
  status text default 'active',
  priority integer default 0,
  failure_count integer default 0,
  success_count integer default 0,
  cooldown_until timestamptz,
  last_used_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.generated_sites (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  title text,
  prompt text,
  folder text,
  deploy_url text,
  status text default 'draft',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.image_generations (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  model text,
  status text default 'pending',
  prompt text,
  image_url text,
  credits_charged numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.image_models (
  id uuid default gen_random_uuid() not null,
  slug text,
  display_name text,
  name text,
  provider text,
  description text,
  unit_cost_usd numeric,
  credits numeric,
  is_active boolean default true,
  supports_image_editing boolean default false,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.image_provider_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  api_key text,
  key_cipher text,
  key_iv text,
  key_hint text,
  status text default 'active',
  failure_count integer default 0,
  cooldown_until timestamptz,
  last_used_at timestamptz,
  last_error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.kashier_orders (
  id text not null,
  order_id text,
  user_id uuid,
  plan text,
  tier text,
  interval text,
  sku text,
  slot text,
  amount numeric,
  currency text,
  credits numeric,
  status text default 'pending',
  method text,
  mode text,
  channel text,
  kashier_ref text,
  save_card boolean default false,
  saved_card jsonb,
  card_token text,
  card_agreement_id text,
  card_masked text,
  auto_renew boolean default false,
  renewal boolean default false,
  renewal_for text,
  renewal_failures integer default 0,
  trial_days integer,
  direct_api boolean default false,
  raw jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.long_run_events (
  id uuid default gen_random_uuid() not null,
  run_id uuid,
  type text,
  title text,
  detail text,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.long_runs (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  conversation_id uuid,
  goal text,
  status text default 'queued',
  provider text,
  phase text,
  status_text text,
  external_run_id text,
  live_view_url text,
  error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.mail_messages (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  direction text,
  folder text,
  from_address text,
  to_address text,
  subject text,
  snippet text,
  body text,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.manus_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  api_key text,
  label text,
  status text default 'active',
  priority integer default 0,
  failure_count integer default 0,
  success_count integer default 0,
  cooldown_until timestamptz,
  last_used_at timestamptz,
  last_error text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.mcp_call_log (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  connection_id uuid,
  server_name text,
  tool_name text,
  arguments jsonb,
  status text,
  error text,
  duration_ms integer,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.mcp_connections (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text,
  url text,
  transport text,
  auth_mode text,
  auth_headers jsonb,
  oauth jsonb,
  enabled boolean default true,
  state text default 'disconnected',
  tools jsonb default '[]'::jsonb,
  tool_names text[] default '{}'::text[],
  capabilities jsonb default '{}'::jsonb,
  protocol_version text,
  last_error text,
  last_probed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.mcp_oauth_states (
  state text not null,
  user_id uuid,
  connection_id uuid,
  code_verifier text,
  metadata jsonb default '{}'::jsonb,
  expires_at timestamptz,
  created_at timestamptz default now(),
  primary key (state)
);

create table if not exists public.mcp_tool_approvals (
  connection_id uuid not null,
  tool_name text not null,
  user_id uuid,
  scope text default 'always',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (connection_id, tool_name)
);

create table if not exists public.morning_record_deliveries (
  id uuid default gen_random_uuid() not null,
  idempotency_key text,
  user_id uuid,
  bot_id uuid,
  local_date date,
  status text,
  message_id uuid,
  attempts integer default 1,
  tts_chars integer,
  duration_seconds double precision,
  error text,
  notes jsonb default '[]'::jsonb,
  test boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.page_views (
  id text not null,
  visitor_id text,
  session_id text,
  path text,
  country text,
  referrer text,
  user_agent text,
  user_id uuid,
  duration_ms bigint,
  ended_at timestamptz,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.payment_events (
  id uuid default gen_random_uuid() not null,
  provider text,
  provider_event_id text,
  event_type text,
  order_id text,
  user_id uuid,
  plan text,
  status text,
  trial_ends_at timestamptz,
  raw jsonb,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.pending_video_jobs (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  generation_id text,
  provider text,
  model_slug text,
  status text default 'pending',
  duration_seconds numeric,
  resolution text,
  credits_charged numeric,
  refunded boolean default false,
  video_url text,
  error text,
  api_key_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.pipedream_accounts (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  app_slug text,
  account_id text,
  account_name text,
  external_user_id text,
  healthy boolean default true,
  enabled boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.pipedream_tool_settings (
  user_id uuid not null,
  app_slug text not null,
  enabled boolean default true,
  settings jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (user_id, app_slug)
);

create table if not exists public.service_keys (
  id uuid default gen_random_uuid() not null,
  provider text,
  label text,
  key_cipher text,
  key_iv text,
  key_hint text,
  api_key text,
  status text default 'active',
  failure_count integer default 0,
  fail_count integer default 0,
  cooldown_until timestamptz,
  banned_at timestamptz,
  last_used_at timestamptz,
  last_error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.skills (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text,
  description text,
  instructions text,
  body text,
  enabled boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.slo_events (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  event text,
  duration_ms integer,
  ok boolean default true,
  meta jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.team_agent_events (
  id uuid default gen_random_uuid() not null,
  workspace_id uuid,
  agent_id uuid,
  user_id uuid,
  event_type text,
  content text,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.team_agents (
  id uuid default gen_random_uuid() not null,
  workspace_id uuid,
  user_id uuid,
  name text,
  role text,
  task text,
  status text default 'running',
  last_result text,
  cycles integer default 0,
  next_run_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.team_runner_secrets (
  singleton boolean default true not null,
  token text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  check (singleton),
  primary key (singleton)
);

create table if not exists public.team_task_items (
  id uuid default gen_random_uuid() not null,
  task_id uuid,
  user_id uuid,
  bot_id uuid,
  slice text default '',
  status text default 'running',
  result text,
  error text,
  steps_used integer default 0,
  idempotency_key text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.team_tasks (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  group_id uuid,
  conversation_id uuid,
  coordinator_bot_id uuid,
  goal text default '',
  status text default 'running',
  plan jsonb default '[]'::jsonb,
  budget_steps integer default 96,
  spent_steps integer default 0,
  report text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  finished_at timestamptz,
  primary key (id)
);

create table if not exists public.team_workspaces (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  name text,
  goal text,
  status text default 'running',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.trial_notifications (
  user_id uuid not null,
  kind text not null,
  channel text not null default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  sent_at timestamptz,
  check (kind = 'day2' or kind = 'expiry24h'),
  primary key (user_id, kind)
);

create table if not exists public.usage_rates (
  id uuid default gen_random_uuid() not null,
  rate_key text,
  unit text,
  usd_per_unit numeric,
  credits_per_unit numeric,
  active boolean default true,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.usage_turns (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  session_id text,
  status text default 'open',
  input_chars integer default 0,
  output_chars integer default 0,
  model_tier text,
  machine text,
  awake_seconds numeric,
  credits_charged numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  settled_at timestamptz,
  primary key (id)
);

create table if not exists public.user_memory_entries (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  domain text default 'general',
  key text,
  value text,
  kind text,
  confidence numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.video_models (
  id uuid default gen_random_uuid() not null,
  slug text,
  display_name text,
  name text,
  provider text,
  description text,
  unit_cost_usd numeric,
  credits numeric,
  is_active boolean default true,
  supports_image_editing boolean default false,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.voice_call_sessions (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  bot_id uuid,
  conversation_id uuid,
  group_id uuid,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer default 0,
  turns integer default 0,
  tts_chars integer default 0,
  stt_seconds integer default 0,
  est_cost_usd numeric default 0,
  language text default 'en',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.whatsapp_links (
  id uuid default gen_random_uuid() not null,
  phone text,
  user_id uuid,
  bot_id uuid,
  conversation_id uuid,
  status text default 'pending',
  code_hash text,
  expires_at timestamptz,
  linked_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.workspace_members (
  id uuid default gen_random_uuid() not null,
  workspace_id uuid,
  user_id uuid,
  role text default 'member',
  monthly_limit numeric,
  monthly_used numeric default 0,
  joined_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);

create table if not exists public.workspaces (
  id uuid default gen_random_uuid() not null,
  owner_id uuid,
  name text,
  plan text,
  credits numeric default 0,
  default_member_monthly_limit numeric,
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (id)
);
-- ===== 4. columns the code uses that types.ts lacks =========================
alter table public.agent_jobs add column if not exists checkpoint jsonb;
alter table public.agent_jobs add column if not exists lease_until timestamptz;
alter table public.agent_jobs add column if not exists next_run_at timestamptz;
alter table public.agent_jobs add column if not exists steps_used integer default 0;
alter table public.agent_jobs add column if not exists budget_steps integer;
alter table public.agent_jobs add column if not exists deadline_at timestamptz;
alter table public.agent_jobs add column if not exists notify_call boolean default false;
alter table public.agent_jobs add column if not exists notified_at timestamptz;
alter table public.agent_jobs add column if not exists attempts integer default 0;
alter table public.agent_jobs add column if not exists cancel_requested_at timestamptz;
alter table public.agent_jobs add column if not exists kind text;
alter table public.agent_jobs add column if not exists source text;
alter table public.agent_jobs add column if not exists priority integer default 0;
alter table public.agent_jobs add column if not exists progress text;
alter table public.agent_jobs add column if not exists tool_log jsonb default '[]'::jsonb;
alter table public.agent_jobs add column if not exists waiting_detail text;
alter table public.agent_jobs add column if not exists last_update_at timestamptz;
alter table public.agent_jobs add column if not exists metadata jsonb default '{}'::jsonb;
alter table public.agent_memories add column if not exists source text;
alter table public.agent_memories add column if not exists source_conversation_id uuid;
alter table public.agent_memories add column if not exists kind text;
alter table public.agent_routines add column if not exists time_zone text;
alter table public.agent_routines add column if not exists bot_id uuid;
alter table public.bots add column if not exists is_public boolean default false;
alter table public.card_billing add column if not exists auto_renew boolean default false;
alter table public.conversations add column if not exists context_summary text;
alter table public.conversations add column if not exists context_summary_at timestamptz;
alter table public.conversations add column if not exists channel text;
alter table public.conversations add column if not exists delegated_from uuid;
alter table public.messages add column if not exists reply_to uuid;
alter table public.messages add column if not exists channel text;
alter table public.payment_orders add column if not exists attribution jsonb;
alter table public.payment_orders add column if not exists referred_by uuid;
alter table public.payment_orders add column if not exists raw jsonb;
alter table public.people_group_invites add column if not exists expires_at timestamptz;
alter table public.people_group_invites add column if not exists revoked_at timestamptz;
alter table public.people_threads add column if not exists username text;
alter table public.people_threads add column if not exists direct_key text;
alter table public.profiles add column if not exists plan text default 'free';
alter table public.profiles add column if not exists trial_ends_at timestamptz;
alter table public.profiles add column if not exists credits numeric default 0;
alter table public.profiles add column if not exists active_workspace_id uuid;
alter table public.profiles add column if not exists referred_by uuid;
alter table public.profiles add column if not exists phone_e164 text;
alter table public.provider_api_keys add column if not exists label text;
alter table public.provider_api_keys add column if not exists notes text;
alter table public.provider_api_keys add column if not exists priority integer default 0;
alter table public.provider_api_keys add column if not exists success_count integer default 0;
alter table public.provider_api_keys add column if not exists is_active boolean default true;
alter table public.subscriptions add column if not exists id uuid default gen_random_uuid();
alter table public.subscriptions add column if not exists status text default 'active';
alter table public.subscriptions add column if not exists tier text;
alter table public.subscriptions add column if not exists product_id text;
alter table public.subscriptions add column if not exists amount numeric;
alter table public.subscriptions add column if not exists amount_cents bigint;
alter table public.subscriptions add column if not exists currency text;
alter table public.subscriptions add column if not exists auto_renew boolean default false;
alter table public.subscriptions add column if not exists card_token text;
alter table public.subscriptions add column if not exists card_agreement_id text;
alter table public.subscriptions add column if not exists card_masked text;
alter table public.subscriptions add column if not exists renewal_failures integer default 0;
alter table public.subscriptions add column if not exists expires_at timestamptz;
alter table public.subscriptions add column if not exists end_date timestamptz;
alter table public.subscriptions add column if not exists next_billing_date timestamptz;
alter table public.subscriptions add column if not exists dodo_subscription_id text;
alter table public.subscriptions add column if not exists raw jsonb;
alter table public.subscriptions add column if not exists cancel_at_period_end boolean default false;
alter table public.subscriptions add column if not exists cancelled_at timestamptz;
alter table public.vault_items add column if not exists secret_ciphertext text;
-- ===== 5. unique indexes (skipped with NOTICE if duplicates exist) ==========
do $$
begin
  if to_regclass('public.subscriptions') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='subscriptions_user_id_uniq')
     and not exists (select 1 from public.subscriptions where user_id is not null group by user_id having count(*) > 1) then
    create unique index subscriptions_user_id_uniq on public.subscriptions (user_id);
  elsif to_regclass('public.subscriptions') is not null
     and exists (select 1 from public.subscriptions where user_id is not null group by user_id having count(*) > 1) then
    raise notice 'SKIPPED unique index subscriptions_user_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index subscriptions_user_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.provider_api_keys') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='provider_api_keys_provider_api_key_uniq')
     and not exists (select 1 from public.provider_api_keys where provider is not null group by provider, api_key having count(*) > 1) then
    create unique index provider_api_keys_provider_api_key_uniq on public.provider_api_keys (provider, api_key);
  elsif to_regclass('public.provider_api_keys') is not null
     and exists (select 1 from public.provider_api_keys where provider is not null group by provider, api_key having count(*) > 1) then
    raise notice 'SKIPPED unique index provider_api_keys_provider_api_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index provider_api_keys_provider_api_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.people_reactions') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='people_reactions_message_id_user_id_uniq')
     and not exists (select 1 from public.people_reactions where message_id is not null group by message_id, user_id having count(*) > 1) then
    create unique index people_reactions_message_id_user_id_uniq on public.people_reactions (message_id, user_id);
  elsif to_regclass('public.people_reactions') is not null
     and exists (select 1 from public.people_reactions where message_id is not null group by message_id, user_id having count(*) > 1) then
    raise notice 'SKIPPED unique index people_reactions_message_id_user_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index people_reactions_message_id_user_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.telegram_inbox') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='telegram_inbox_doc_id_update_id_uniq')
     and not exists (select 1 from public.telegram_inbox where doc_id is not null group by doc_id, update_id having count(*) > 1) then
    create unique index telegram_inbox_doc_id_update_id_uniq on public.telegram_inbox (doc_id, update_id);
  elsif to_regclass('public.telegram_inbox') is not null
     and exists (select 1 from public.telegram_inbox where doc_id is not null group by doc_id, update_id having count(*) > 1) then
    raise notice 'SKIPPED unique index telegram_inbox_doc_id_update_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index telegram_inbox_doc_id_update_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='profiles_username_uniq')
     and not exists (select 1 from public.profiles where username is not null and username is not null group by username having count(*) > 1) then
    create unique index profiles_username_uniq on public.profiles (username) where username is not null;
  elsif to_regclass('public.profiles') is not null
     and exists (select 1 from public.profiles where username is not null and username is not null group by username having count(*) > 1) then
    raise notice 'SKIPPED unique index profiles_username_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index profiles_username_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='people_threads_username_uniq')
     and not exists (select 1 from public.people_threads where username is not null and username is not null group by username having count(*) > 1) then
    create unique index people_threads_username_uniq on public.people_threads (username) where username is not null;
  elsif to_regclass('public.people_threads') is not null
     and exists (select 1 from public.people_threads where username is not null and username is not null group by username having count(*) > 1) then
    raise notice 'SKIPPED unique index people_threads_username_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index people_threads_username_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='people_threads_direct_key_uniq')
     and not exists (select 1 from public.people_threads where direct_key is not null and direct_key is not null group by direct_key having count(*) > 1) then
    create unique index people_threads_direct_key_uniq on public.people_threads (direct_key) where direct_key is not null;
  elsif to_regclass('public.people_threads') is not null
     and exists (select 1 from public.people_threads where direct_key is not null and direct_key is not null group by direct_key having count(*) > 1) then
    raise notice 'SKIPPED unique index people_threads_direct_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index people_threads_direct_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.gift_cards') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='gift_cards_code_uniq')
     and not exists (select 1 from public.gift_cards where code is not null group by code having count(*) > 1) then
    create unique index gift_cards_code_uniq on public.gift_cards (code);
  elsif to_regclass('public.gift_cards') is not null
     and exists (select 1 from public.gift_cards where code is not null group by code having count(*) > 1) then
    raise notice 'SKIPPED unique index gift_cards_code_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index gift_cards_code_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.gift_cards') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='gift_cards_order_id_uniq')
     and not exists (select 1 from public.gift_cards where order_id is not null and order_id is not null group by order_id having count(*) > 1) then
    create unique index gift_cards_order_id_uniq on public.gift_cards (order_id) where order_id is not null;
  elsif to_regclass('public.gift_cards') is not null
     and exists (select 1 from public.gift_cards where order_id is not null and order_id is not null group by order_id having count(*) > 1) then
    raise notice 'SKIPPED unique index gift_cards_order_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index gift_cards_order_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.ceyo_api_keys') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='ceyo_api_keys_key_hash_uniq')
     and not exists (select 1 from public.ceyo_api_keys where key_hash is not null group by key_hash having count(*) > 1) then
    create unique index ceyo_api_keys_key_hash_uniq on public.ceyo_api_keys (key_hash);
  elsif to_regclass('public.ceyo_api_keys') is not null
     and exists (select 1 from public.ceyo_api_keys where key_hash is not null group by key_hash having count(*) > 1) then
    raise notice 'SKIPPED unique index ceyo_api_keys_key_hash_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index ceyo_api_keys_key_hash_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.referral_marketers') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='referral_marketers_code_uniq')
     and not exists (select 1 from public.referral_marketers where code is not null group by code having count(*) > 1) then
    create unique index referral_marketers_code_uniq on public.referral_marketers (code);
  elsif to_regclass('public.referral_marketers') is not null
     and exists (select 1 from public.referral_marketers where code is not null group by code having count(*) > 1) then
    raise notice 'SKIPPED unique index referral_marketers_code_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index referral_marketers_code_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.referral_marketers') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='referral_marketers_owner_id_uniq')
     and not exists (select 1 from public.referral_marketers where owner_id is not null group by owner_id having count(*) > 1) then
    create unique index referral_marketers_owner_id_uniq on public.referral_marketers (owner_id);
  elsif to_regclass('public.referral_marketers') is not null
     and exists (select 1 from public.referral_marketers where owner_id is not null group by owner_id having count(*) > 1) then
    raise notice 'SKIPPED unique index referral_marketers_owner_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index referral_marketers_owner_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.native_push_tokens') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='native_push_tokens_token_uniq')
     and not exists (select 1 from public.native_push_tokens where token is not null group by token having count(*) > 1) then
    create unique index native_push_tokens_token_uniq on public.native_push_tokens (token);
  elsif to_regclass('public.native_push_tokens') is not null
     and exists (select 1 from public.native_push_tokens where token is not null group by token having count(*) > 1) then
    raise notice 'SKIPPED unique index native_push_tokens_token_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index native_push_tokens_token_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.phone_numbers') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='phone_numbers_telnyx_number_id_uniq')
     and not exists (select 1 from public.phone_numbers where telnyx_number_id is not null and telnyx_number_id is not null group by telnyx_number_id having count(*) > 1) then
    create unique index phone_numbers_telnyx_number_id_uniq on public.phone_numbers (telnyx_number_id) where telnyx_number_id is not null;
  elsif to_regclass('public.phone_numbers') is not null
     and exists (select 1 from public.phone_numbers where telnyx_number_id is not null and telnyx_number_id is not null group by telnyx_number_id having count(*) > 1) then
    raise notice 'SKIPPED unique index phone_numbers_telnyx_number_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index phone_numbers_telnyx_number_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.channel_identities') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='channel_identities_platform_external_user_id_uniq')
     and not exists (select 1 from public.channel_identities where platform is not null group by platform, external_user_id having count(*) > 1) then
    create unique index channel_identities_platform_external_user_id_uniq on public.channel_identities (platform, external_user_id);
  elsif to_regclass('public.channel_identities') is not null
     and exists (select 1 from public.channel_identities where platform is not null group by platform, external_user_id having count(*) > 1) then
    raise notice 'SKIPPED unique index channel_identities_platform_external_user_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index channel_identities_platform_external_user_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.channel_pairings') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='channel_pairings_token_hash_uniq')
     and not exists (select 1 from public.channel_pairings where token_hash is not null group by token_hash having count(*) > 1) then
    create unique index channel_pairings_token_hash_uniq on public.channel_pairings (token_hash);
  elsif to_regclass('public.channel_pairings') is not null
     and exists (select 1 from public.channel_pairings where token_hash is not null group by token_hash having count(*) > 1) then
    raise notice 'SKIPPED unique index channel_pairings_token_hash_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index channel_pairings_token_hash_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.agent_browser_contexts') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='agent_browser_contexts_bot_id_uniq')
     and not exists (select 1 from public.agent_browser_contexts where bot_id is not null group by bot_id having count(*) > 1) then
    create unique index agent_browser_contexts_bot_id_uniq on public.agent_browser_contexts (bot_id);
  elsif to_regclass('public.agent_browser_contexts') is not null
     and exists (select 1 from public.agent_browser_contexts where bot_id is not null group by bot_id having count(*) > 1) then
    raise notice 'SKIPPED unique index agent_browser_contexts_bot_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index agent_browser_contexts_bot_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.agent_usage_operations') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='agent_usage_operations_user_id_operation_key_uniq')
     and not exists (select 1 from public.agent_usage_operations where user_id is not null group by user_id, operation_key having count(*) > 1) then
    create unique index agent_usage_operations_user_id_operation_key_uniq on public.agent_usage_operations (user_id, operation_key);
  elsif to_regclass('public.agent_usage_operations') is not null
     and exists (select 1 from public.agent_usage_operations where user_id is not null group by user_id, operation_key having count(*) > 1) then
    raise notice 'SKIPPED unique index agent_usage_operations_user_id_operation_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index agent_usage_operations_user_id_operation_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.mcp_tool_approvals') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='mcp_tool_approvals_connection_id_tool_name_uniq')
     and not exists (select 1 from public.mcp_tool_approvals where connection_id is not null group by connection_id, tool_name having count(*) > 1) then
    create unique index mcp_tool_approvals_connection_id_tool_name_uniq on public.mcp_tool_approvals (connection_id, tool_name);
  elsif to_regclass('public.mcp_tool_approvals') is not null
     and exists (select 1 from public.mcp_tool_approvals where connection_id is not null group by connection_id, tool_name having count(*) > 1) then
    raise notice 'SKIPPED unique index mcp_tool_approvals_connection_id_tool_name_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index mcp_tool_approvals_connection_id_tool_name_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.pipedream_accounts') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='pipedream_accounts_user_id_app_slug_uniq')
     and not exists (select 1 from public.pipedream_accounts where user_id is not null group by user_id, app_slug having count(*) > 1) then
    create unique index pipedream_accounts_user_id_app_slug_uniq on public.pipedream_accounts (user_id, app_slug);
  elsif to_regclass('public.pipedream_accounts') is not null
     and exists (select 1 from public.pipedream_accounts where user_id is not null group by user_id, app_slug having count(*) > 1) then
    raise notice 'SKIPPED unique index pipedream_accounts_user_id_app_slug_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index pipedream_accounts_user_id_app_slug_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.agent_memory') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='agent_memory_user_id_domain_key_uniq')
     and not exists (select 1 from public.agent_memory where user_id is not null group by user_id, domain, key having count(*) > 1) then
    create unique index agent_memory_user_id_domain_key_uniq on public.agent_memory (user_id, domain, key);
  elsif to_regclass('public.agent_memory') is not null
     and exists (select 1 from public.agent_memory where user_id is not null group by user_id, domain, key having count(*) > 1) then
    raise notice 'SKIPPED unique index agent_memory_user_id_domain_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index agent_memory_user_id_domain_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.app_kv') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='app_kv_project_id_user_id_key_uniq')
     and not exists (select 1 from public.app_kv where project_id is not null group by project_id, user_id, key having count(*) > 1) then
    create unique index app_kv_project_id_user_id_key_uniq on public.app_kv (project_id, user_id, key);
  elsif to_regclass('public.app_kv') is not null
     and exists (select 1 from public.app_kv where project_id is not null group by project_id, user_id, key having count(*) > 1) then
    raise notice 'SKIPPED unique index app_kv_project_id_user_id_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index app_kv_project_id_user_id_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.agent_job_effects') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='agent_job_effects_job_id_fingerprint_uniq')
     and not exists (select 1 from public.agent_job_effects where job_id is not null group by job_id, fingerprint having count(*) > 1) then
    create unique index agent_job_effects_job_id_fingerprint_uniq on public.agent_job_effects (job_id, fingerprint);
  elsif to_regclass('public.agent_job_effects') is not null
     and exists (select 1 from public.agent_job_effects where job_id is not null group by job_id, fingerprint having count(*) > 1) then
    raise notice 'SKIPPED unique index agent_job_effects_job_id_fingerprint_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index agent_job_effects_job_id_fingerprint_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.team_task_items') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='team_task_items_idempotency_key_uniq')
     and not exists (select 1 from public.team_task_items where idempotency_key is not null and idempotency_key is not null group by idempotency_key having count(*) > 1) then
    create unique index team_task_items_idempotency_key_uniq on public.team_task_items (idempotency_key) where idempotency_key is not null;
  elsif to_regclass('public.team_task_items') is not null
     and exists (select 1 from public.team_task_items where idempotency_key is not null and idempotency_key is not null group by idempotency_key having count(*) > 1) then
    raise notice 'SKIPPED unique index team_task_items_idempotency_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index team_task_items_idempotency_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.morning_record_deliveries') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='morning_record_deliveries_idempotency_key_uniq')
     and not exists (select 1 from public.morning_record_deliveries where idempotency_key is not null group by idempotency_key having count(*) > 1) then
    create unique index morning_record_deliveries_idempotency_key_uniq on public.morning_record_deliveries (idempotency_key);
  elsif to_regclass('public.morning_record_deliveries') is not null
     and exists (select 1 from public.morning_record_deliveries where idempotency_key is not null group by idempotency_key having count(*) > 1) then
    raise notice 'SKIPPED unique index morning_record_deliveries_idempotency_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index morning_record_deliveries_idempotency_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.control_devices') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='control_devices_token_hash_uniq')
     and not exists (select 1 from public.control_devices where token_hash is not null group by token_hash having count(*) > 1) then
    create unique index control_devices_token_hash_uniq on public.control_devices (token_hash);
  elsif to_regclass('public.control_devices') is not null
     and exists (select 1 from public.control_devices where token_hash is not null group by token_hash having count(*) > 1) then
    raise notice 'SKIPPED unique index control_devices_token_hash_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index control_devices_token_hash_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.desktop_devices') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='desktop_devices_token_hash_uniq')
     and not exists (select 1 from public.desktop_devices where token_hash is not null group by token_hash having count(*) > 1) then
    create unique index desktop_devices_token_hash_uniq on public.desktop_devices (token_hash);
  elsif to_regclass('public.desktop_devices') is not null
     and exists (select 1 from public.desktop_devices where token_hash is not null group by token_hash having count(*) > 1) then
    raise notice 'SKIPPED unique index desktop_devices_token_hash_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index desktop_devices_token_hash_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.whatsapp_links') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='whatsapp_links_code_hash_uniq')
     and not exists (select 1 from public.whatsapp_links where code_hash is not null and code_hash is not null group by code_hash having count(*) > 1) then
    create unique index whatsapp_links_code_hash_uniq on public.whatsapp_links (code_hash) where code_hash is not null;
  elsif to_regclass('public.whatsapp_links') is not null
     and exists (select 1 from public.whatsapp_links where code_hash is not null and code_hash is not null group by code_hash having count(*) > 1) then
    raise notice 'SKIPPED unique index whatsapp_links_code_hash_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index whatsapp_links_code_hash_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.workspace_members') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='workspace_members_workspace_id_user_id_uniq')
     and not exists (select 1 from public.workspace_members where workspace_id is not null group by workspace_id, user_id having count(*) > 1) then
    create unique index workspace_members_workspace_id_user_id_uniq on public.workspace_members (workspace_id, user_id);
  elsif to_regclass('public.workspace_members') is not null
     and exists (select 1 from public.workspace_members where workspace_id is not null group by workspace_id, user_id having count(*) > 1) then
    raise notice 'SKIPPED unique index workspace_members_workspace_id_user_id_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index workspace_members_workspace_id_user_id_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.usage_rates') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='usage_rates_rate_key_uniq')
     and not exists (select 1 from public.usage_rates where rate_key is not null group by rate_key having count(*) > 1) then
    create unique index usage_rates_rate_key_uniq on public.usage_rates (rate_key);
  elsif to_regclass('public.usage_rates') is not null
     and exists (select 1 from public.usage_rates where rate_key is not null group by rate_key having count(*) > 1) then
    raise notice 'SKIPPED unique index usage_rates_rate_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index usage_rates_rate_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.agent_tools_registry') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='agent_tools_registry_tool_key_uniq')
     and not exists (select 1 from public.agent_tools_registry where tool_key is not null group by tool_key having count(*) > 1) then
    create unique index agent_tools_registry_tool_key_uniq on public.agent_tools_registry (tool_key);
  elsif to_regclass('public.agent_tools_registry') is not null
     and exists (select 1 from public.agent_tools_registry where tool_key is not null group by tool_key having count(*) > 1) then
    raise notice 'SKIPPED unique index agent_tools_registry_tool_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index agent_tools_registry_tool_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.billing_catalog') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='billing_catalog_sku_uniq')
     and not exists (select 1 from public.billing_catalog where sku is not null and sku is not null group by sku having count(*) > 1) then
    create unique index billing_catalog_sku_uniq on public.billing_catalog (sku) where sku is not null;
  elsif to_regclass('public.billing_catalog') is not null
     and exists (select 1 from public.billing_catalog where sku is not null and sku is not null group by sku having count(*) > 1) then
    raise notice 'SKIPPED unique index billing_catalog_sku_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index billing_catalog_sku_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.credit_transactions') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='credit_transactions_operation_key_uniq')
     and not exists (select 1 from public.credit_transactions where operation_key is not null and operation_key is not null group by operation_key having count(*) > 1) then
    create unique index credit_transactions_operation_key_uniq on public.credit_transactions (operation_key) where operation_key is not null;
  elsif to_regclass('public.credit_transactions') is not null
     and exists (select 1 from public.credit_transactions where operation_key is not null and operation_key is not null group by operation_key having count(*) > 1) then
    raise notice 'SKIPPED unique index credit_transactions_operation_key_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index credit_transactions_operation_key_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.image_models') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='image_models_slug_uniq')
     and not exists (select 1 from public.image_models where slug is not null and slug is not null group by slug having count(*) > 1) then
    create unique index image_models_slug_uniq on public.image_models (slug) where slug is not null;
  elsif to_regclass('public.image_models') is not null
     and exists (select 1 from public.image_models where slug is not null and slug is not null group by slug having count(*) > 1) then
    raise notice 'SKIPPED unique index image_models_slug_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index image_models_slug_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.video_models') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='video_models_slug_uniq')
     and not exists (select 1 from public.video_models where slug is not null and slug is not null group by slug having count(*) > 1) then
    create unique index video_models_slug_uniq on public.video_models (slug) where slug is not null;
  elsif to_regclass('public.video_models') is not null
     and exists (select 1 from public.video_models where slug is not null and slug is not null group by slug having count(*) > 1) then
    raise notice 'SKIPPED unique index video_models_slug_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index video_models_slug_uniq: column drift, see verify file';
end $$;

do $$
begin
  if to_regclass('public.alibaba_video_models') is not null
     and not exists (select 1 from pg_indexes where schemaname='public' and indexname='alibaba_video_models_slug_uniq')
     and not exists (select 1 from public.alibaba_video_models where slug is not null and slug is not null group by slug having count(*) > 1) then
    create unique index alibaba_video_models_slug_uniq on public.alibaba_video_models (slug) where slug is not null;
  elsif to_regclass('public.alibaba_video_models') is not null
     and exists (select 1 from public.alibaba_video_models where slug is not null and slug is not null group by slug having count(*) > 1) then
    raise notice 'SKIPPED unique index alibaba_video_models_slug_uniq: duplicate rows exist; dedupe manually, nothing was deleted';
  end if;
exception when undefined_column then
  raise notice 'SKIPPED unique index alibaba_video_models_slug_uniq: column drift, see verify file';
end $$;
-- ===== 6. lookup indexes =====================================================
do $$ begin
  if to_regclass('public.messages') is not null then
    create index if not exists messages_conversation_id_created_at_idx on public.messages (conversation_id, created_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index messages_conversation_id_created_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null then
    create index if not exists people_messages_thread_id_created_at_idx on public.people_messages (thread_id, created_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index people_messages_thread_id_created_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.people_thread_members') is not null then
    create index if not exists people_thread_members_user_id_idx on public.people_thread_members (user_id);
  end if;
exception when undefined_column then raise notice 'SKIPPED index people_thread_members_user_id_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null then
    create index if not exists agent_jobs_user_id_status_idx on public.agent_jobs (user_id, status);
  end if;
exception when undefined_column then raise notice 'SKIPPED index agent_jobs_user_id_status_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null then
    create index if not exists agent_jobs_status_next_run_at_idx on public.agent_jobs (status, next_run_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index agent_jobs_status_next_run_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.agent_routines') is not null then
    create index if not exists agent_routines_active_next_run_at_idx on public.agent_routines (active, next_run_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index agent_routines_active_next_run_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.conversations') is not null then
    create index if not exists conversations_user_id_updated_at_desc_idx on public.conversations (user_id, updated_at desc);
  end if;
exception when undefined_column then raise notice 'SKIPPED index conversations_user_id_updated_at_desc_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.bots') is not null then
    create index if not exists bots_user_id_idx on public.bots (user_id);
  end if;
exception when undefined_column then raise notice 'SKIPPED index bots_user_id_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.payment_orders') is not null then
    create index if not exists payment_orders_user_id_created_at_desc_idx on public.payment_orders (user_id, created_at desc);
  end if;
exception when undefined_column then raise notice 'SKIPPED index payment_orders_user_id_created_at_desc_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.subscriptions') is not null then
    create index if not exists subscriptions_status_current_period_end_idx on public.subscriptions (status, current_period_end);
  end if;
exception when undefined_column then raise notice 'SKIPPED index subscriptions_status_current_period_end_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.trial_token_usage') is not null then
    create index if not exists trial_token_usage_user_id_usage_day_idx on public.trial_token_usage (user_id, usage_day);
  end if;
exception when undefined_column then raise notice 'SKIPPED index trial_token_usage_user_id_usage_day_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.agent_usage_operations') is not null then
    create index if not exists agent_usage_operations_user_id_created_at_desc_idx on public.agent_usage_operations (user_id, created_at desc);
  end if;
exception when undefined_column then raise notice 'SKIPPED index agent_usage_operations_user_id_created_at_desc_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.control_commands') is not null then
    create index if not exists control_commands_device_id_status_created_at_idx on public.control_commands (device_id, status, created_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index control_commands_device_id_status_created_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.desktop_commands') is not null then
    create index if not exists desktop_commands_device_id_status_created_at_idx on public.desktop_commands (device_id, status, created_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index desktop_commands_device_id_status_created_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.team_agents') is not null then
    create index if not exists team_agents_status_next_run_at_idx on public.team_agents (status, next_run_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index team_agents_status_next_run_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.card_billing') is not null then
    create index if not exists card_billing_status_next_charge_at_idx on public.card_billing (status, next_charge_at);
  end if;
exception when undefined_column then raise notice 'SKIPPED index card_billing_status_next_charge_at_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.image_generations') is not null then
    create index if not exists image_generations_user_id_created_at_desc_idx on public.image_generations (user_id, created_at desc);
  end if;
exception when undefined_column then raise notice 'SKIPPED index image_generations_user_id_created_at_desc_idx: column drift';
end $$;
do $$ begin
  if to_regclass('public.credit_transactions') is not null then
    create index if not exists credit_transactions_user_id_created_at_desc_idx on public.credit_transactions (user_id, created_at desc);
  end if;
exception when undefined_column then raise notice 'SKIPPED index credit_transactions_user_id_created_at_desc_idx: column drift';
end $$;
-- ===== 7. foreign keys (NOT VALID; validate after orphan review) ============
do $$ begin
  if to_regclass('public.agent_action_requests') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_action_requests_conversation_id_fkey') then
    alter table public.agent_action_requests add constraint agent_action_requests_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_action_requests_conversation_id_fkey on agent_action_requests: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_artifacts') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='agent_artifacts_bot_id_fkey') then
    alter table public.agent_artifacts add constraint agent_artifacts_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_artifacts_bot_id_fkey on agent_artifacts: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_browser_contexts') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='agent_browser_contexts_bot_id_fkey') then
    alter table public.agent_browser_contexts add constraint agent_browser_contexts_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_browser_contexts_bot_id_fkey on agent_browser_contexts: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_calls') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='agent_calls_bot_id_fkey') then
    alter table public.agent_calls add constraint agent_calls_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_calls_bot_id_fkey on agent_calls: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_calls') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_calls_conversation_id_fkey') then
    alter table public.agent_calls add constraint agent_calls_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_calls_conversation_id_fkey on agent_calls: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_documents') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='agent_documents_bot_id_fkey') then
    alter table public.agent_documents add constraint agent_documents_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_documents_bot_id_fkey on agent_documents: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='agent_jobs_bot_id_fkey') then
    alter table public.agent_jobs add constraint agent_jobs_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_jobs_bot_id_fkey on agent_jobs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_jobs_conversation_id_fkey') then
    alter table public.agent_jobs add constraint agent_jobs_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_jobs_conversation_id_fkey on agent_jobs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_memories') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='agent_memories_bot_id_fkey') then
    alter table public.agent_memories add constraint agent_memories_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_memories_bot_id_fkey on agent_memories: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_routine_runs') is not null and to_regclass('public.agent_routines') is not null
     and not exists (select 1 from pg_constraint where conname='agent_routine_runs_routine_id_fkey') then
    alter table public.agent_routine_runs add constraint agent_routine_runs_routine_id_fkey foreign key (routine_id) references public.agent_routines (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_routine_runs_routine_id_fkey on agent_routine_runs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_routines') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_routines_conversation_id_fkey') then
    alter table public.agent_routines add constraint agent_routines_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_routines_conversation_id_fkey on agent_routines: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_sandboxes') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_sandboxes_conversation_id_fkey') then
    alter table public.agent_sandboxes add constraint agent_sandboxes_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_sandboxes_conversation_id_fkey on agent_sandboxes: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_usage_balances') is not null and to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_constraint where conname='agent_usage_balances_user_id_fkey') then
    alter table public.agent_usage_balances add constraint agent_usage_balances_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_usage_balances_user_id_fkey on agent_usage_balances: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_usage_operations') is not null and to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_constraint where conname='agent_usage_operations_user_id_fkey') then
    alter table public.agent_usage_operations add constraint agent_usage_operations_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK agent_usage_operations_user_id_fkey on agent_usage_operations: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_group_members') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='bot_group_members_bot_id_fkey') then
    alter table public.bot_group_members add constraint bot_group_members_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK bot_group_members_bot_id_fkey on bot_group_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_group_members') is not null and to_regclass('public.bot_groups') is not null
     and not exists (select 1 from pg_constraint where conname='bot_group_members_group_id_fkey') then
    alter table public.bot_group_members add constraint bot_group_members_group_id_fkey foreign key (group_id) references public.bot_groups (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK bot_group_members_group_id_fkey on bot_group_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_groups') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='bot_groups_coordinator_id_fkey') then
    alter table public.bot_groups add constraint bot_groups_coordinator_id_fkey foreign key (coordinator_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK bot_groups_coordinator_id_fkey on bot_groups: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_phone_agents') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='bot_phone_agents_bot_id_fkey') then
    alter table public.bot_phone_agents add constraint bot_phone_agents_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK bot_phone_agents_bot_id_fkey on bot_phone_agents: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_skills') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='bot_skills_bot_id_fkey') then
    alter table public.bot_skills add constraint bot_skills_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK bot_skills_bot_id_fkey on bot_skills: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.channel_deliveries') is not null and to_regclass('public.channel_identities') is not null
     and not exists (select 1 from pg_constraint where conname='channel_deliveries_identity_id_fkey') then
    alter table public.channel_deliveries add constraint channel_deliveries_identity_id_fkey foreign key (identity_id) references public.channel_identities (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK channel_deliveries_identity_id_fkey on channel_deliveries: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.channel_identities') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='channel_identities_bot_id_fkey') then
    alter table public.channel_identities add constraint channel_identities_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK channel_identities_bot_id_fkey on channel_identities: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.channel_identities') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='channel_identities_conversation_id_fkey') then
    alter table public.channel_identities add constraint channel_identities_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK channel_identities_conversation_id_fkey on channel_identities: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.channel_pairings') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='channel_pairings_bot_id_fkey') then
    alter table public.channel_pairings add constraint channel_pairings_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK channel_pairings_bot_id_fkey on channel_pairings: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.conversations') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='conversations_bot_id_fkey') then
    alter table public.conversations add constraint conversations_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK conversations_bot_id_fkey on conversations: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.conversations') is not null and to_regclass('public.bot_groups') is not null
     and not exists (select 1 from pg_constraint where conname='conversations_group_id_fkey') then
    alter table public.conversations add constraint conversations_group_id_fkey foreign key (group_id) references public.bot_groups (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK conversations_group_id_fkey on conversations: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.gift_cards') is not null and to_regclass('public.payment_orders') is not null
     and not exists (select 1 from pg_constraint where conname='gift_cards_order_id_fkey') then
    alter table public.gift_cards add constraint gift_cards_order_id_fkey foreign key (order_id) references public.payment_orders (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK gift_cards_order_id_fkey on gift_cards: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.messages') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='messages_bot_id_fkey') then
    alter table public.messages add constraint messages_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK messages_bot_id_fkey on messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.messages') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='messages_conversation_id_fkey') then
    alter table public.messages add constraint messages_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK messages_conversation_id_fkey on messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_group_invites') is not null and to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_constraint where conname='people_group_invites_thread_id_fkey') then
    alter table public.people_group_invites add constraint people_group_invites_thread_id_fkey foreign key (thread_id) references public.people_threads (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_group_invites_thread_id_fkey on people_group_invites: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_group_join_requests') is not null and to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_constraint where conname='people_group_join_requests_thread_id_fkey') then
    alter table public.people_group_join_requests add constraint people_group_join_requests_thread_id_fkey foreign key (thread_id) references public.people_threads (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_group_join_requests_thread_id_fkey on people_group_join_requests: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='people_messages_bot_id_fkey') then
    alter table public.people_messages add constraint people_messages_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_messages_bot_id_fkey on people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null and to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_constraint where conname='people_messages_thread_id_fkey') then
    alter table public.people_messages add constraint people_messages_thread_id_fkey foreign key (thread_id) references public.people_threads (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_messages_thread_id_fkey on people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null and to_regclass('public.people_messages') is not null
     and not exists (select 1 from pg_constraint where conname='people_reactions_message_id_fkey') then
    alter table public.people_reactions add constraint people_reactions_message_id_fkey foreign key (message_id) references public.people_messages (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_reactions_message_id_fkey on people_reactions: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_bots') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='people_thread_bots_bot_id_fkey') then
    alter table public.people_thread_bots add constraint people_thread_bots_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_thread_bots_bot_id_fkey on people_thread_bots: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_bots') is not null and to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_constraint where conname='people_thread_bots_thread_id_fkey') then
    alter table public.people_thread_bots add constraint people_thread_bots_thread_id_fkey foreign key (thread_id) references public.people_threads (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_thread_bots_thread_id_fkey on people_thread_bots: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_members') is not null and to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_constraint where conname='people_thread_members_thread_id_fkey') then
    alter table public.people_thread_members add constraint people_thread_members_thread_id_fkey foreign key (thread_id) references public.people_threads (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK people_thread_members_thread_id_fkey on people_thread_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.phone_calls') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='phone_calls_bot_id_fkey') then
    alter table public.phone_calls add constraint phone_calls_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK phone_calls_bot_id_fkey on phone_calls: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.phone_calls') is not null and to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='phone_calls_conversation_id_fkey') then
    alter table public.phone_calls add constraint phone_calls_conversation_id_fkey foreign key (conversation_id) references public.conversations (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK phone_calls_conversation_id_fkey on phone_calls: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.phone_numbers') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='phone_numbers_bot_id_fkey') then
    alter table public.phone_numbers add constraint phone_numbers_bot_id_fkey foreign key (bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK phone_numbers_bot_id_fkey on phone_numbers: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_app_api_keys') is not null and to_regclass('public.platform_apps') is not null
     and not exists (select 1 from pg_constraint where conname='platform_app_api_keys_app_id_fkey') then
    alter table public.platform_app_api_keys add constraint platform_app_api_keys_app_id_fkey foreign key (app_id) references public.platform_apps (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_app_api_keys_app_id_fkey on platform_app_api_keys: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_audit_events') is not null and to_regclass('public.platform_apps') is not null
     and not exists (select 1 from pg_constraint where conname='platform_audit_events_app_id_fkey') then
    alter table public.platform_audit_events add constraint platform_audit_events_app_id_fkey foreign key (app_id) references public.platform_apps (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_audit_events_app_id_fkey on platform_audit_events: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_oauth_codes') is not null and to_regclass('public.platform_apps') is not null
     and not exists (select 1 from pg_constraint where conname='platform_oauth_codes_app_id_fkey') then
    alter table public.platform_oauth_codes add constraint platform_oauth_codes_app_id_fkey foreign key (app_id) references public.platform_apps (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_oauth_codes_app_id_fkey on platform_oauth_codes: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_oauth_tokens') is not null and to_regclass('public.platform_apps') is not null
     and not exists (select 1 from pg_constraint where conname='platform_oauth_tokens_app_id_fkey') then
    alter table public.platform_oauth_tokens add constraint platform_oauth_tokens_app_id_fkey foreign key (app_id) references public.platform_apps (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_oauth_tokens_app_id_fkey on platform_oauth_tokens: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_rate_windows') is not null and to_regclass('public.platform_app_api_keys') is not null
     and not exists (select 1 from pg_constraint where conname='platform_rate_windows_api_key_id_fkey') then
    alter table public.platform_rate_windows add constraint platform_rate_windows_api_key_id_fkey foreign key (api_key_id) references public.platform_app_api_keys (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_rate_windows_api_key_id_fkey on platform_rate_windows: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_usage_logs') is not null and to_regclass('public.platform_app_api_keys') is not null
     and not exists (select 1 from pg_constraint where conname='platform_usage_logs_api_key_id_fkey') then
    alter table public.platform_usage_logs add constraint platform_usage_logs_api_key_id_fkey foreign key (api_key_id) references public.platform_app_api_keys (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_usage_logs_api_key_id_fkey on platform_usage_logs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_usage_logs') is not null and to_regclass('public.platform_apps') is not null
     and not exists (select 1 from pg_constraint where conname='platform_usage_logs_app_id_fkey') then
    alter table public.platform_usage_logs add constraint platform_usage_logs_app_id_fkey foreign key (app_id) references public.platform_apps (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK platform_usage_logs_app_id_fkey on platform_usage_logs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.profiles') is not null and to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='profiles_primary_bot_id_fkey') then
    alter table public.profiles add constraint profiles_primary_bot_id_fkey foreign key (primary_bot_id) references public.bots (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK profiles_primary_bot_id_fkey on profiles: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.subscriptions') is not null and to_regclass('public.payment_orders') is not null
     and not exists (select 1 from pg_constraint where conname='subscriptions_last_order_id_fkey') then
    alter table public.subscriptions add constraint subscriptions_last_order_id_fkey foreign key (last_order_id) references public.payment_orders (id) on delete set null not valid;
  end if;
exception when others then raise notice 'SKIPPED FK subscriptions_last_order_id_fkey on subscriptions: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.telegram_inbox') is not null and to_regclass('public.agent_documents') is not null
     and not exists (select 1 from pg_constraint where conname='telegram_inbox_doc_id_fkey') then
    alter table public.telegram_inbox add constraint telegram_inbox_doc_id_fkey foreign key (doc_id) references public.agent_documents (id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED FK telegram_inbox_doc_id_fkey on telegram_inbox: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_action_requests') is not null
     and not exists (select 1 from pg_constraint where conname='agent_action_requests_user_id_auth_fkey') then
    alter table public.agent_action_requests add constraint agent_action_requests_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_action_requests_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_artifacts') is not null
     and not exists (select 1 from pg_constraint where conname='agent_artifacts_user_id_auth_fkey') then
    alter table public.agent_artifacts add constraint agent_artifacts_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_artifacts_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_browser_contexts') is not null
     and not exists (select 1 from pg_constraint where conname='agent_browser_contexts_user_id_auth_fkey') then
    alter table public.agent_browser_contexts add constraint agent_browser_contexts_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_browser_contexts_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_browser_tasks') is not null
     and not exists (select 1 from pg_constraint where conname='agent_browser_tasks_user_id_auth_fkey') then
    alter table public.agent_browser_tasks add constraint agent_browser_tasks_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_browser_tasks_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_browser_usage') is not null
     and not exists (select 1 from pg_constraint where conname='agent_browser_usage_user_id_auth_fkey') then
    alter table public.agent_browser_usage add constraint agent_browser_usage_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_browser_usage_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_calls') is not null
     and not exists (select 1 from pg_constraint where conname='agent_calls_user_id_auth_fkey') then
    alter table public.agent_calls add constraint agent_calls_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_calls_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_documents') is not null
     and not exists (select 1 from pg_constraint where conname='agent_documents_user_id_auth_fkey') then
    alter table public.agent_documents add constraint agent_documents_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_documents_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null
     and not exists (select 1 from pg_constraint where conname='agent_jobs_user_id_auth_fkey') then
    alter table public.agent_jobs add constraint agent_jobs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_jobs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_memories') is not null
     and not exists (select 1 from pg_constraint where conname='agent_memories_user_id_auth_fkey') then
    alter table public.agent_memories add constraint agent_memories_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_memories_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_memory') is not null
     and not exists (select 1 from pg_constraint where conname='agent_memory_user_id_auth_fkey') then
    alter table public.agent_memory add constraint agent_memory_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_memory_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_plans') is not null
     and not exists (select 1 from pg_constraint where conname='agent_plans_user_id_auth_fkey') then
    alter table public.agent_plans add constraint agent_plans_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_plans_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_routine_runs') is not null
     and not exists (select 1 from pg_constraint where conname='agent_routine_runs_user_id_auth_fkey') then
    alter table public.agent_routine_runs add constraint agent_routine_runs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_routine_runs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_routines') is not null
     and not exists (select 1 from pg_constraint where conname='agent_routines_user_id_auth_fkey') then
    alter table public.agent_routines add constraint agent_routines_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_routines_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_sandboxes') is not null
     and not exists (select 1 from pg_constraint where conname='agent_sandboxes_user_id_auth_fkey') then
    alter table public.agent_sandboxes add constraint agent_sandboxes_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_sandboxes_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_schedules') is not null
     and not exists (select 1 from pg_constraint where conname='agent_schedules_user_id_auth_fkey') then
    alter table public.agent_schedules add constraint agent_schedules_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_schedules_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_tool_invocations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_tool_invocations_user_id_auth_fkey') then
    alter table public.agent_tool_invocations add constraint agent_tool_invocations_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_tool_invocations_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_trials') is not null
     and not exists (select 1 from pg_constraint where conname='agent_trials_user_id_auth_fkey') then
    alter table public.agent_trials add constraint agent_trials_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_trials_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_usage_balances') is not null
     and not exists (select 1 from pg_constraint where conname='agent_usage_balances_user_id_auth_fkey') then
    alter table public.agent_usage_balances add constraint agent_usage_balances_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_usage_balances_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_usage_operations') is not null
     and not exists (select 1 from pg_constraint where conname='agent_usage_operations_user_id_auth_fkey') then
    alter table public.agent_usage_operations add constraint agent_usage_operations_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agent_usage_operations_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agentsky_free_video_usage') is not null
     and not exists (select 1 from pg_constraint where conname='agentsky_free_video_usage_user_id_auth_fkey') then
    alter table public.agentsky_free_video_usage add constraint agentsky_free_video_usage_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK agentsky_free_video_usage_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.ai_personalization') is not null
     and not exists (select 1 from pg_constraint where conname='ai_personalization_user_id_auth_fkey') then
    alter table public.ai_personalization add constraint ai_personalization_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK ai_personalization_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.api_rate_limits') is not null
     and not exists (select 1 from pg_constraint where conname='api_rate_limits_user_id_auth_fkey') then
    alter table public.api_rate_limits add constraint api_rate_limits_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK api_rate_limits_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.app_kv') is not null
     and not exists (select 1 from pg_constraint where conname='app_kv_user_id_auth_fkey') then
    alter table public.app_kv add constraint app_kv_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK app_kv_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_group_memories') is not null
     and not exists (select 1 from pg_constraint where conname='bot_group_memories_user_id_auth_fkey') then
    alter table public.bot_group_memories add constraint bot_group_memories_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK bot_group_memories_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_groups') is not null
     and not exists (select 1 from pg_constraint where conname='bot_groups_owner_id_auth_fkey') then
    alter table public.bot_groups add constraint bot_groups_owner_id_auth_fkey foreign key (owner_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK bot_groups_owner_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_skills') is not null
     and not exists (select 1 from pg_constraint where conname='bot_skills_user_id_auth_fkey') then
    alter table public.bot_skills add constraint bot_skills_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK bot_skills_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bots') is not null
     and not exists (select 1 from pg_constraint where conname='bots_owner_id_auth_fkey') then
    alter table public.bots add constraint bots_owner_id_auth_fkey foreign key (owner_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK bots_owner_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.card_billing') is not null
     and not exists (select 1 from pg_constraint where conname='card_billing_user_id_auth_fkey') then
    alter table public.card_billing add constraint card_billing_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK card_billing_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.ceyo_api_jobs') is not null
     and not exists (select 1 from pg_constraint where conname='ceyo_api_jobs_user_id_auth_fkey') then
    alter table public.ceyo_api_jobs add constraint ceyo_api_jobs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK ceyo_api_jobs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.ceyo_api_keys') is not null
     and not exists (select 1 from pg_constraint where conname='ceyo_api_keys_user_id_auth_fkey') then
    alter table public.ceyo_api_keys add constraint ceyo_api_keys_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK ceyo_api_keys_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.ceyo_api_usage') is not null
     and not exists (select 1 from pg_constraint where conname='ceyo_api_usage_user_id_auth_fkey') then
    alter table public.ceyo_api_usage add constraint ceyo_api_usage_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK ceyo_api_usage_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.ceyo_startup_applications') is not null
     and not exists (select 1 from pg_constraint where conname='ceyo_startup_applications_user_id_auth_fkey') then
    alter table public.ceyo_startup_applications add constraint ceyo_startup_applications_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK ceyo_startup_applications_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.channel_identities') is not null
     and not exists (select 1 from pg_constraint where conname='channel_identities_user_id_auth_fkey') then
    alter table public.channel_identities add constraint channel_identities_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK channel_identities_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.channel_pairings') is not null
     and not exists (select 1 from pg_constraint where conname='channel_pairings_user_id_auth_fkey') then
    alter table public.channel_pairings add constraint channel_pairings_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK channel_pairings_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.computer_events') is not null
     and not exists (select 1 from pg_constraint where conname='computer_events_user_id_auth_fkey') then
    alter table public.computer_events add constraint computer_events_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK computer_events_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.computer_memory') is not null
     and not exists (select 1 from pg_constraint where conname='computer_memory_user_id_auth_fkey') then
    alter table public.computer_memory add constraint computer_memory_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK computer_memory_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.computer_tasks') is not null
     and not exists (select 1 from pg_constraint where conname='computer_tasks_user_id_auth_fkey') then
    alter table public.computer_tasks add constraint computer_tasks_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK computer_tasks_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.content_reports') is not null
     and not exists (select 1 from pg_constraint where conname='content_reports_user_id_auth_fkey') then
    alter table public.content_reports add constraint content_reports_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK content_reports_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.contest_participants') is not null
     and not exists (select 1 from pg_constraint where conname='contest_participants_user_id_auth_fkey') then
    alter table public.contest_participants add constraint contest_participants_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK contest_participants_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.control_commands') is not null
     and not exists (select 1 from pg_constraint where conname='control_commands_user_id_auth_fkey') then
    alter table public.control_commands add constraint control_commands_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK control_commands_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.control_devices') is not null
     and not exists (select 1 from pg_constraint where conname='control_devices_user_id_auth_fkey') then
    alter table public.control_devices add constraint control_devices_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK control_devices_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_constraint where conname='conversations_user_id_auth_fkey') then
    alter table public.conversations add constraint conversations_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK conversations_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.credit_transactions') is not null
     and not exists (select 1 from pg_constraint where conname='credit_transactions_user_id_auth_fkey') then
    alter table public.credit_transactions add constraint credit_transactions_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK credit_transactions_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.desktop_commands') is not null
     and not exists (select 1 from pg_constraint where conname='desktop_commands_user_id_auth_fkey') then
    alter table public.desktop_commands add constraint desktop_commands_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK desktop_commands_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.desktop_devices') is not null
     and not exists (select 1 from pg_constraint where conname='desktop_devices_user_id_auth_fkey') then
    alter table public.desktop_devices add constraint desktop_devices_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK desktop_devices_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.desktop_pairing_codes') is not null
     and not exists (select 1 from pg_constraint where conname='desktop_pairing_codes_user_id_auth_fkey') then
    alter table public.desktop_pairing_codes add constraint desktop_pairing_codes_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK desktop_pairing_codes_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.dev_deploys') is not null
     and not exists (select 1 from pg_constraint where conname='dev_deploys_user_id_auth_fkey') then
    alter table public.dev_deploys add constraint dev_deploys_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK dev_deploys_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.dev_events') is not null
     and not exists (select 1 from pg_constraint where conname='dev_events_user_id_auth_fkey') then
    alter table public.dev_events add constraint dev_events_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK dev_events_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.dev_projects') is not null
     and not exists (select 1 from pg_constraint where conname='dev_projects_user_id_auth_fkey') then
    alter table public.dev_projects add constraint dev_projects_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK dev_projects_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.dev_runs') is not null
     and not exists (select 1 from pg_constraint where conname='dev_runs_user_id_auth_fkey') then
    alter table public.dev_runs add constraint dev_runs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK dev_runs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.dev_tasks') is not null
     and not exists (select 1 from pg_constraint where conname='dev_tasks_user_id_auth_fkey') then
    alter table public.dev_tasks add constraint dev_tasks_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK dev_tasks_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.dodo_orders') is not null
     and not exists (select 1 from pg_constraint where conname='dodo_orders_user_id_auth_fkey') then
    alter table public.dodo_orders add constraint dodo_orders_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK dodo_orders_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.free_video_call_daily_usage') is not null
     and not exists (select 1 from pg_constraint where conname='free_video_call_daily_usage_user_id_auth_fkey') then
    alter table public.free_video_call_daily_usage add constraint free_video_call_daily_usage_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK free_video_call_daily_usage_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.generated_sites') is not null
     and not exists (select 1 from pg_constraint where conname='generated_sites_user_id_auth_fkey') then
    alter table public.generated_sites add constraint generated_sites_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK generated_sites_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.image_generations') is not null
     and not exists (select 1 from pg_constraint where conname='image_generations_user_id_auth_fkey') then
    alter table public.image_generations add constraint image_generations_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK image_generations_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.kashier_orders') is not null
     and not exists (select 1 from pg_constraint where conname='kashier_orders_user_id_auth_fkey') then
    alter table public.kashier_orders add constraint kashier_orders_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK kashier_orders_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.long_runs') is not null
     and not exists (select 1 from pg_constraint where conname='long_runs_user_id_auth_fkey') then
    alter table public.long_runs add constraint long_runs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK long_runs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.mail_messages') is not null
     and not exists (select 1 from pg_constraint where conname='mail_messages_user_id_auth_fkey') then
    alter table public.mail_messages add constraint mail_messages_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK mail_messages_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.mcp_call_log') is not null
     and not exists (select 1 from pg_constraint where conname='mcp_call_log_user_id_auth_fkey') then
    alter table public.mcp_call_log add constraint mcp_call_log_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK mcp_call_log_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.mcp_connections') is not null
     and not exists (select 1 from pg_constraint where conname='mcp_connections_user_id_auth_fkey') then
    alter table public.mcp_connections add constraint mcp_connections_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK mcp_connections_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.mcp_oauth_states') is not null
     and not exists (select 1 from pg_constraint where conname='mcp_oauth_states_user_id_auth_fkey') then
    alter table public.mcp_oauth_states add constraint mcp_oauth_states_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK mcp_oauth_states_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.mcp_tool_approvals') is not null
     and not exists (select 1 from pg_constraint where conname='mcp_tool_approvals_user_id_auth_fkey') then
    alter table public.mcp_tool_approvals add constraint mcp_tool_approvals_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK mcp_tool_approvals_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.messages') is not null
     and not exists (select 1 from pg_constraint where conname='messages_user_id_auth_fkey') then
    alter table public.messages add constraint messages_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK messages_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.morning_record_deliveries') is not null
     and not exists (select 1 from pg_constraint where conname='morning_record_deliveries_user_id_auth_fkey') then
    alter table public.morning_record_deliveries add constraint morning_record_deliveries_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK morning_record_deliveries_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.native_push_tokens') is not null
     and not exists (select 1 from pg_constraint where conname='native_push_tokens_user_id_auth_fkey') then
    alter table public.native_push_tokens add constraint native_push_tokens_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK native_push_tokens_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.native_voice_devices') is not null
     and not exists (select 1 from pg_constraint where conname='native_voice_devices_user_id_auth_fkey') then
    alter table public.native_voice_devices add constraint native_voice_devices_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK native_voice_devices_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.page_views') is not null
     and not exists (select 1 from pg_constraint where conname='page_views_user_id_auth_fkey') then
    alter table public.page_views add constraint page_views_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK page_views_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.payment_events') is not null
     and not exists (select 1 from pg_constraint where conname='payment_events_user_id_auth_fkey') then
    alter table public.payment_events add constraint payment_events_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK payment_events_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.payment_orders') is not null
     and not exists (select 1 from pg_constraint where conname='payment_orders_user_id_auth_fkey') then
    alter table public.payment_orders add constraint payment_orders_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK payment_orders_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.pending_video_jobs') is not null
     and not exists (select 1 from pg_constraint where conname='pending_video_jobs_user_id_auth_fkey') then
    alter table public.pending_video_jobs add constraint pending_video_jobs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK pending_video_jobs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_group_join_requests') is not null
     and not exists (select 1 from pg_constraint where conname='people_group_join_requests_user_id_auth_fkey') then
    alter table public.people_group_join_requests add constraint people_group_join_requests_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK people_group_join_requests_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null
     and not exists (select 1 from pg_constraint where conname='people_reactions_user_id_auth_fkey') then
    alter table public.people_reactions add constraint people_reactions_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK people_reactions_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_members') is not null
     and not exists (select 1 from pg_constraint where conname='people_thread_members_user_id_auth_fkey') then
    alter table public.people_thread_members add constraint people_thread_members_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK people_thread_members_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.phone_calls') is not null
     and not exists (select 1 from pg_constraint where conname='phone_calls_user_id_auth_fkey') then
    alter table public.phone_calls add constraint phone_calls_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK phone_calls_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.phone_numbers') is not null
     and not exists (select 1 from pg_constraint where conname='phone_numbers_owner_id_auth_fkey') then
    alter table public.phone_numbers add constraint phone_numbers_owner_id_auth_fkey foreign key (owner_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK phone_numbers_owner_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.pipedream_accounts') is not null
     and not exists (select 1 from pg_constraint where conname='pipedream_accounts_user_id_auth_fkey') then
    alter table public.pipedream_accounts add constraint pipedream_accounts_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK pipedream_accounts_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.pipedream_tool_settings') is not null
     and not exists (select 1 from pg_constraint where conname='pipedream_tool_settings_user_id_auth_fkey') then
    alter table public.pipedream_tool_settings add constraint pipedream_tool_settings_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK pipedream_tool_settings_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_oauth_codes') is not null
     and not exists (select 1 from pg_constraint where conname='platform_oauth_codes_user_id_auth_fkey') then
    alter table public.platform_oauth_codes add constraint platform_oauth_codes_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK platform_oauth_codes_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_oauth_tokens') is not null
     and not exists (select 1 from pg_constraint where conname='platform_oauth_tokens_user_id_auth_fkey') then
    alter table public.platform_oauth_tokens add constraint platform_oauth_tokens_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK platform_oauth_tokens_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.platform_usage_logs') is not null
     and not exists (select 1 from pg_constraint where conname='platform_usage_logs_user_id_auth_fkey') then
    alter table public.platform_usage_logs add constraint platform_usage_logs_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK platform_usage_logs_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_constraint where conname='profiles_id_auth_fkey') then
    alter table public.profiles add constraint profiles_id_auth_fkey foreign key (id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK profiles_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.referral_events') is not null
     and not exists (select 1 from pg_constraint where conname='referral_events_user_id_auth_fkey') then
    alter table public.referral_events add constraint referral_events_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK referral_events_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.referral_marketers') is not null
     and not exists (select 1 from pg_constraint where conname='referral_marketers_owner_id_auth_fkey') then
    alter table public.referral_marketers add constraint referral_marketers_owner_id_auth_fkey foreign key (owner_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK referral_marketers_owner_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.skills') is not null
     and not exists (select 1 from pg_constraint where conname='skills_user_id_auth_fkey') then
    alter table public.skills add constraint skills_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK skills_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.slo_events') is not null
     and not exists (select 1 from pg_constraint where conname='slo_events_user_id_auth_fkey') then
    alter table public.slo_events add constraint slo_events_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK slo_events_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.subscriptions') is not null
     and not exists (select 1 from pg_constraint where conname='subscriptions_user_id_auth_fkey') then
    alter table public.subscriptions add constraint subscriptions_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK subscriptions_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.team_agent_events') is not null
     and not exists (select 1 from pg_constraint where conname='team_agent_events_user_id_auth_fkey') then
    alter table public.team_agent_events add constraint team_agent_events_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK team_agent_events_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.team_agents') is not null
     and not exists (select 1 from pg_constraint where conname='team_agents_user_id_auth_fkey') then
    alter table public.team_agents add constraint team_agents_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK team_agents_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.team_task_items') is not null
     and not exists (select 1 from pg_constraint where conname='team_task_items_user_id_auth_fkey') then
    alter table public.team_task_items add constraint team_task_items_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK team_task_items_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.team_tasks') is not null
     and not exists (select 1 from pg_constraint where conname='team_tasks_user_id_auth_fkey') then
    alter table public.team_tasks add constraint team_tasks_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK team_tasks_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.team_workspaces') is not null
     and not exists (select 1 from pg_constraint where conname='team_workspaces_user_id_auth_fkey') then
    alter table public.team_workspaces add constraint team_workspaces_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK team_workspaces_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.telegram_inbox') is not null
     and not exists (select 1 from pg_constraint where conname='telegram_inbox_user_id_auth_fkey') then
    alter table public.telegram_inbox add constraint telegram_inbox_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK telegram_inbox_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.trial_notifications') is not null
     and not exists (select 1 from pg_constraint where conname='trial_notifications_user_id_auth_fkey') then
    alter table public.trial_notifications add constraint trial_notifications_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK trial_notifications_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.trial_token_usage') is not null
     and not exists (select 1 from pg_constraint where conname='trial_token_usage_user_id_auth_fkey') then
    alter table public.trial_token_usage add constraint trial_token_usage_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK trial_token_usage_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.usage_turns') is not null
     and not exists (select 1 from pg_constraint where conname='usage_turns_user_id_auth_fkey') then
    alter table public.usage_turns add constraint usage_turns_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK usage_turns_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.user_memory_entries') is not null
     and not exists (select 1 from pg_constraint where conname='user_memory_entries_user_id_auth_fkey') then
    alter table public.user_memory_entries add constraint user_memory_entries_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK user_memory_entries_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.user_roles') is not null
     and not exists (select 1 from pg_constraint where conname='user_roles_user_id_auth_fkey') then
    alter table public.user_roles add constraint user_roles_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK user_roles_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.user_settings') is not null
     and not exists (select 1 from pg_constraint where conname='user_settings_user_id_auth_fkey') then
    alter table public.user_settings add constraint user_settings_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK user_settings_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.vault_items') is not null
     and not exists (select 1 from pg_constraint where conname='vault_items_user_id_auth_fkey') then
    alter table public.vault_items add constraint vault_items_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK vault_items_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.voice_call_sessions') is not null
     and not exists (select 1 from pg_constraint where conname='voice_call_sessions_user_id_auth_fkey') then
    alter table public.voice_call_sessions add constraint voice_call_sessions_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK voice_call_sessions_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.whatsapp_links') is not null
     and not exists (select 1 from pg_constraint where conname='whatsapp_links_user_id_auth_fkey') then
    alter table public.whatsapp_links add constraint whatsapp_links_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK whatsapp_links_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspace_members') is not null
     and not exists (select 1 from pg_constraint where conname='workspace_members_user_id_auth_fkey') then
    alter table public.workspace_members add constraint workspace_members_user_id_auth_fkey foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK workspace_members_user_id_auth_fkey: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspaces') is not null
     and not exists (select 1 from pg_constraint where conname='workspaces_owner_id_auth_fkey') then
    alter table public.workspaces add constraint workspaces_owner_id_auth_fkey foreign key (owner_id) references auth.users(id) on delete cascade not valid;
  end if;
exception when others then raise notice 'SKIPPED auth FK workspaces_owner_id_auth_fkey: %', sqlerrm;
end $$;
-- ===== 8. RLS + policies + grants ============================================
do $$ begin if to_regclass('public.abliteration_keys') is not null then execute 'alter table public.abliteration_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.abliteration_keys') is not null then execute 'revoke all on public.abliteration_keys from anon'; execute 'grant all on public.abliteration_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.abliteration_keys') is not null then execute 'revoke all on public.abliteration_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_action_requests') is not null then execute 'alter table public.agent_action_requests enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_action_requests') is not null then execute 'revoke all on public.agent_action_requests from anon'; execute 'grant all on public.agent_action_requests to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_action_requests') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_action_requests' and policyname='agent_action_requests_owner_all') then
    execute 'create policy agent_action_requests_owner_all on public.agent_action_requests for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_action_requests_owner_all on agent_action_requests: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_action_requests') is not null then execute 'revoke all on public.agent_action_requests from authenticated'; execute 'grant select, insert, update, delete on public.agent_action_requests to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_artifacts') is not null then execute 'alter table public.agent_artifacts enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_artifacts') is not null then execute 'revoke all on public.agent_artifacts from anon'; execute 'grant all on public.agent_artifacts to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_artifacts') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_artifacts' and policyname='agent_artifacts_owner_select') then
    execute 'create policy agent_artifacts_owner_select on public.agent_artifacts for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_artifacts_owner_select on agent_artifacts: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_artifacts') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_artifacts' and policyname='agent_artifacts_owner_delete') then
    execute 'create policy agent_artifacts_owner_delete on public.agent_artifacts for delete to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_artifacts_owner_delete on agent_artifacts: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_artifacts') is not null then execute 'revoke all on public.agent_artifacts from authenticated'; execute 'grant select, delete on public.agent_artifacts to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_contexts') is not null then execute 'alter table public.agent_browser_contexts enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_contexts') is not null then execute 'revoke all on public.agent_browser_contexts from anon'; execute 'grant all on public.agent_browser_contexts to service_role'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_contexts') is not null then execute 'revoke all on public.agent_browser_contexts from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_tasks') is not null then execute 'alter table public.agent_browser_tasks enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_tasks') is not null then execute 'revoke all on public.agent_browser_tasks from anon'; execute 'grant all on public.agent_browser_tasks to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_browser_tasks') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_browser_tasks' and policyname='agent_browser_tasks_owner_select') then
    execute 'create policy agent_browser_tasks_owner_select on public.agent_browser_tasks for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_browser_tasks_owner_select on agent_browser_tasks: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_browser_tasks') is not null then execute 'revoke all on public.agent_browser_tasks from authenticated'; execute 'grant select on public.agent_browser_tasks to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_usage') is not null then execute 'alter table public.agent_browser_usage enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_usage') is not null then execute 'revoke all on public.agent_browser_usage from anon'; execute 'grant all on public.agent_browser_usage to service_role'; end if; end $$;
do $$ begin if to_regclass('public.agent_browser_usage') is not null then execute 'revoke all on public.agent_browser_usage from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_calls') is not null then execute 'alter table public.agent_calls enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_calls') is not null then execute 'revoke all on public.agent_calls from anon'; execute 'grant all on public.agent_calls to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_calls') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_calls' and policyname='agent_calls_owner_select') then
    execute 'create policy agent_calls_owner_select on public.agent_calls for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_calls_owner_select on agent_calls: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_calls') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_calls' and policyname='agent_calls_owner_update') then
    execute 'create policy agent_calls_owner_update on public.agent_calls for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_calls_owner_update on agent_calls: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_calls') is not null then execute 'revoke all on public.agent_calls from authenticated'; execute 'grant select, update on public.agent_calls to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_documents') is not null then execute 'alter table public.agent_documents enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_documents') is not null then execute 'revoke all on public.agent_documents from anon'; execute 'grant all on public.agent_documents to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_documents') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_documents' and policyname='agent_documents_owner_all') then
    execute 'create policy agent_documents_owner_all on public.agent_documents for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_documents_owner_all on agent_documents: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_documents') is not null then execute 'revoke all on public.agent_documents from authenticated'; execute 'grant select, insert, update, delete on public.agent_documents to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_job_effects') is not null then execute 'alter table public.agent_job_effects enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_job_effects') is not null then execute 'revoke all on public.agent_job_effects from anon'; execute 'grant all on public.agent_job_effects to service_role'; end if; end $$;
do $$ begin if to_regclass('public.agent_job_effects') is not null then execute 'revoke all on public.agent_job_effects from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_jobs') is not null then execute 'alter table public.agent_jobs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_jobs') is not null then execute 'revoke all on public.agent_jobs from anon'; execute 'grant all on public.agent_jobs to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_jobs' and policyname='agent_jobs_owner_select') then
    execute 'create policy agent_jobs_owner_select on public.agent_jobs for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_jobs_owner_select on agent_jobs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_jobs' and policyname='agent_jobs_owner_update') then
    execute 'create policy agent_jobs_owner_update on public.agent_jobs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_jobs_owner_update on agent_jobs: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_jobs') is not null then execute 'revoke all on public.agent_jobs from authenticated'; execute 'grant select, update on public.agent_jobs to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_memories') is not null then execute 'alter table public.agent_memories enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_memories') is not null then execute 'revoke all on public.agent_memories from anon'; execute 'grant all on public.agent_memories to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_memories') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_memories' and policyname='agent_memories_owner_all') then
    execute 'create policy agent_memories_owner_all on public.agent_memories for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_memories_owner_all on agent_memories: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_memories') is not null then execute 'revoke all on public.agent_memories from authenticated'; execute 'grant select, insert, update, delete on public.agent_memories to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_memory') is not null then execute 'alter table public.agent_memory enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_memory') is not null then execute 'revoke all on public.agent_memory from anon'; execute 'grant all on public.agent_memory to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_memory') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_memory' and policyname='agent_memory_owner_all') then
    execute 'create policy agent_memory_owner_all on public.agent_memory for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_memory_owner_all on agent_memory: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_memory') is not null then execute 'revoke all on public.agent_memory from authenticated'; execute 'grant select, insert, update, delete on public.agent_memory to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_plans') is not null then execute 'alter table public.agent_plans enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_plans') is not null then execute 'revoke all on public.agent_plans from anon'; execute 'grant all on public.agent_plans to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_plans') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_plans' and policyname='agent_plans_owner_select') then
    execute 'create policy agent_plans_owner_select on public.agent_plans for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_plans_owner_select on agent_plans: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_plans') is not null then execute 'revoke all on public.agent_plans from authenticated'; execute 'grant select on public.agent_plans to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_prompt_config') is not null then execute 'alter table public.agent_prompt_config enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_prompt_config') is not null then execute 'revoke all on public.agent_prompt_config from anon'; execute 'grant all on public.agent_prompt_config to service_role'; end if; end $$;
do $$ begin if to_regclass('public.agent_prompt_config') is not null then execute 'revoke all on public.agent_prompt_config from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_routine_runs') is not null then execute 'alter table public.agent_routine_runs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_routine_runs') is not null then execute 'revoke all on public.agent_routine_runs from anon'; execute 'grant all on public.agent_routine_runs to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_routine_runs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_routine_runs' and policyname='agent_routine_runs_owner_select') then
    execute 'create policy agent_routine_runs_owner_select on public.agent_routine_runs for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_routine_runs_owner_select on agent_routine_runs: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_routine_runs') is not null then execute 'revoke all on public.agent_routine_runs from authenticated'; execute 'grant select on public.agent_routine_runs to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_routines') is not null then execute 'alter table public.agent_routines enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_routines') is not null then execute 'revoke all on public.agent_routines from anon'; execute 'grant all on public.agent_routines to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_routines') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_routines' and policyname='agent_routines_owner_all') then
    execute 'create policy agent_routines_owner_all on public.agent_routines for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_routines_owner_all on agent_routines: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_routines') is not null then execute 'revoke all on public.agent_routines from authenticated'; execute 'grant select, insert, update, delete on public.agent_routines to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_sandboxes') is not null then execute 'alter table public.agent_sandboxes enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_sandboxes') is not null then execute 'revoke all on public.agent_sandboxes from anon'; execute 'grant all on public.agent_sandboxes to service_role'; end if; end $$;
do $$ begin if to_regclass('public.agent_sandboxes') is not null then execute 'revoke all on public.agent_sandboxes from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_schedules') is not null then execute 'alter table public.agent_schedules enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_schedules') is not null then execute 'revoke all on public.agent_schedules from anon'; execute 'grant all on public.agent_schedules to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_schedules') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_schedules' and policyname='agent_schedules_owner_all') then
    execute 'create policy agent_schedules_owner_all on public.agent_schedules for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_schedules_owner_all on agent_schedules: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_schedules') is not null then execute 'revoke all on public.agent_schedules from authenticated'; execute 'grant select, insert, update, delete on public.agent_schedules to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_tool_invocations') is not null then execute 'alter table public.agent_tool_invocations enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_tool_invocations') is not null then execute 'revoke all on public.agent_tool_invocations from anon'; execute 'grant all on public.agent_tool_invocations to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_tool_invocations') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_tool_invocations' and policyname='agent_tool_invocations_owner_select') then
    execute 'create policy agent_tool_invocations_owner_select on public.agent_tool_invocations for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_tool_invocations_owner_select on agent_tool_invocations: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_tool_invocations') is not null then execute 'revoke all on public.agent_tool_invocations from authenticated'; execute 'grant select on public.agent_tool_invocations to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_tools_registry') is not null then execute 'alter table public.agent_tools_registry enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_tools_registry') is not null then execute 'revoke all on public.agent_tools_registry from anon'; execute 'grant all on public.agent_tools_registry to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_tools_registry') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_tools_registry' and policyname='agent_tools_registry_read_active') then
    execute 'create policy agent_tools_registry_read_active on public.agent_tools_registry for select to authenticated using (coalesce(is_active, true))';
  end if;
exception when others then raise notice 'SKIPPED policy agent_tools_registry_read_active on agent_tools_registry: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_tools_registry') is not null then execute 'revoke insert, update, delete on public.agent_tools_registry from authenticated'; execute 'grant select on public.agent_tools_registry to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_trials') is not null then execute 'alter table public.agent_trials enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_trials') is not null then execute 'revoke all on public.agent_trials from anon'; execute 'grant all on public.agent_trials to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_trials') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_trials' and policyname='agent_trials_owner_select') then
    execute 'create policy agent_trials_owner_select on public.agent_trials for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_trials_owner_select on agent_trials: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_trials') is not null then execute 'revoke all on public.agent_trials from authenticated'; execute 'grant select on public.agent_trials to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_usage_balances') is not null then execute 'alter table public.agent_usage_balances enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_usage_balances') is not null then execute 'revoke all on public.agent_usage_balances from anon'; execute 'grant all on public.agent_usage_balances to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_usage_balances') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_usage_balances' and policyname='agent_usage_balances_owner_select') then
    execute 'create policy agent_usage_balances_owner_select on public.agent_usage_balances for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_usage_balances_owner_select on agent_usage_balances: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_usage_balances') is not null then execute 'revoke all on public.agent_usage_balances from authenticated'; execute 'grant select on public.agent_usage_balances to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agent_usage_operations') is not null then execute 'alter table public.agent_usage_operations enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agent_usage_operations') is not null then execute 'revoke all on public.agent_usage_operations from anon'; execute 'grant all on public.agent_usage_operations to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agent_usage_operations') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agent_usage_operations' and policyname='agent_usage_operations_owner_select') then
    execute 'create policy agent_usage_operations_owner_select on public.agent_usage_operations for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agent_usage_operations_owner_select on agent_usage_operations: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agent_usage_operations') is not null then execute 'revoke all on public.agent_usage_operations from authenticated'; execute 'grant select on public.agent_usage_operations to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agentsky_free_video_usage') is not null then execute 'alter table public.agentsky_free_video_usage enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agentsky_free_video_usage') is not null then execute 'revoke all on public.agentsky_free_video_usage from anon'; execute 'grant all on public.agentsky_free_video_usage to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.agentsky_free_video_usage') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='agentsky_free_video_usage' and policyname='agentsky_free_video_usage_owner_select') then
    execute 'create policy agentsky_free_video_usage_owner_select on public.agentsky_free_video_usage for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy agentsky_free_video_usage_owner_select on agentsky_free_video_usage: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.agentsky_free_video_usage') is not null then execute 'revoke all on public.agentsky_free_video_usage from authenticated'; execute 'grant select on public.agentsky_free_video_usage to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.agentsky_keys') is not null then execute 'alter table public.agentsky_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.agentsky_keys') is not null then execute 'revoke all on public.agentsky_keys from anon'; execute 'grant all on public.agentsky_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.agentsky_keys') is not null then execute 'revoke all on public.agentsky_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.ai_personalization') is not null then execute 'alter table public.ai_personalization enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.ai_personalization') is not null then execute 'revoke all on public.ai_personalization from anon'; execute 'grant all on public.ai_personalization to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.ai_personalization') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='ai_personalization' and policyname='ai_personalization_owner_all') then
    execute 'create policy ai_personalization_owner_all on public.ai_personalization for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy ai_personalization_owner_all on ai_personalization: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.ai_personalization') is not null then execute 'revoke all on public.ai_personalization from authenticated'; execute 'grant select, insert, update, delete on public.ai_personalization to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.alibaba_video_models') is not null then execute 'alter table public.alibaba_video_models enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.alibaba_video_models') is not null then execute 'revoke all on public.alibaba_video_models from anon'; execute 'grant all on public.alibaba_video_models to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.alibaba_video_models') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='alibaba_video_models' and policyname='alibaba_video_models_read_active') then
    execute 'create policy alibaba_video_models_read_active on public.alibaba_video_models for select to authenticated using (coalesce(is_active, true))';
  end if;
exception when others then raise notice 'SKIPPED policy alibaba_video_models_read_active on alibaba_video_models: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.alibaba_video_models') is not null then execute 'revoke insert, update, delete on public.alibaba_video_models from authenticated'; execute 'grant select on public.alibaba_video_models to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.api_keys') is not null then execute 'alter table public.api_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.api_keys') is not null then execute 'revoke all on public.api_keys from anon'; execute 'grant all on public.api_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.api_keys') is not null then execute 'revoke all on public.api_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.api_rate_limits') is not null then execute 'alter table public.api_rate_limits enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.api_rate_limits') is not null then execute 'revoke all on public.api_rate_limits from anon'; execute 'grant all on public.api_rate_limits to service_role'; end if; end $$;
do $$ begin if to_regclass('public.api_rate_limits') is not null then execute 'revoke all on public.api_rate_limits from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.app_cron_secrets') is not null then execute 'alter table public.app_cron_secrets enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.app_cron_secrets') is not null then execute 'revoke all on public.app_cron_secrets from anon'; execute 'grant all on public.app_cron_secrets to service_role'; end if; end $$;
do $$ begin if to_regclass('public.app_cron_secrets') is not null then execute 'revoke all on public.app_cron_secrets from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.app_kv') is not null then execute 'alter table public.app_kv enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.app_kv') is not null then execute 'revoke all on public.app_kv from anon'; execute 'grant all on public.app_kv to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.app_kv') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='app_kv' and policyname='app_kv_owner_all') then
    execute 'create policy app_kv_owner_all on public.app_kv for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy app_kv_owner_all on app_kv: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.app_kv') is not null then execute 'revoke all on public.app_kv from authenticated'; execute 'grant select, insert, update, delete on public.app_kv to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.billing_catalog') is not null then execute 'alter table public.billing_catalog enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.billing_catalog') is not null then execute 'revoke all on public.billing_catalog from anon'; execute 'grant all on public.billing_catalog to service_role'; end if; end $$;
do $$ begin if to_regclass('public.billing_catalog') is not null then execute 'revoke all on public.billing_catalog from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.bot_group_members') is not null then execute 'alter table public.bot_group_members enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.bot_group_members') is not null then execute 'revoke all on public.bot_group_members from anon'; execute 'grant all on public.bot_group_members to service_role'; end if; end $$;
do $$ begin if to_regclass('public.bot_group_memories') is not null then execute 'alter table public.bot_group_memories enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.bot_group_memories') is not null then execute 'revoke all on public.bot_group_memories from anon'; execute 'grant all on public.bot_group_memories to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.bot_group_memories') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='bot_group_memories' and policyname='bot_group_memories_owner_select') then
    execute 'create policy bot_group_memories_owner_select on public.bot_group_memories for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy bot_group_memories_owner_select on bot_group_memories: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.bot_group_memories') is not null then execute 'revoke all on public.bot_group_memories from authenticated'; execute 'grant select on public.bot_group_memories to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.bot_groups') is not null then execute 'alter table public.bot_groups enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.bot_groups') is not null then execute 'revoke all on public.bot_groups from anon'; execute 'grant all on public.bot_groups to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.bot_groups') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='bot_groups' and policyname='bot_groups_owner_all') then
    execute 'create policy bot_groups_owner_all on public.bot_groups for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy bot_groups_owner_all on bot_groups: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.bot_groups') is not null then execute 'revoke all on public.bot_groups from authenticated'; execute 'grant select, insert, update, delete on public.bot_groups to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.bot_phone_agents') is not null then execute 'alter table public.bot_phone_agents enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.bot_phone_agents') is not null then execute 'revoke all on public.bot_phone_agents from anon'; execute 'grant all on public.bot_phone_agents to service_role'; end if; end $$;
do $$ begin if to_regclass('public.bot_phone_agents') is not null then execute 'revoke all on public.bot_phone_agents from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.bot_skills') is not null then execute 'alter table public.bot_skills enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.bot_skills') is not null then execute 'revoke all on public.bot_skills from anon'; execute 'grant all on public.bot_skills to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.bot_skills') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='bot_skills' and policyname='bot_skills_owner_all') then
    execute 'create policy bot_skills_owner_all on public.bot_skills for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy bot_skills_owner_all on bot_skills: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.bot_skills') is not null then execute 'revoke all on public.bot_skills from authenticated'; execute 'grant select, insert, update, delete on public.bot_skills to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.bots') is not null then execute 'alter table public.bots enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.bots') is not null then execute 'revoke all on public.bots from anon'; execute 'grant all on public.bots to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.bots') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='bots' and policyname='bots_owner_all') then
    execute 'create policy bots_owner_all on public.bots for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy bots_owner_all on bots: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.bots') is not null then execute 'revoke all on public.bots from authenticated'; execute 'grant select, insert, update, delete on public.bots to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.brave_keys') is not null then execute 'alter table public.brave_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.brave_keys') is not null then execute 'revoke all on public.brave_keys from anon'; execute 'grant all on public.brave_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.brave_keys') is not null then execute 'revoke all on public.brave_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.browser_use_keys') is not null then execute 'alter table public.browser_use_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.browser_use_keys') is not null then execute 'revoke all on public.browser_use_keys from anon'; execute 'grant all on public.browser_use_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.browser_use_keys') is not null then execute 'revoke all on public.browser_use_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.card_billing') is not null then execute 'alter table public.card_billing enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.card_billing') is not null then execute 'revoke all on public.card_billing from anon'; execute 'grant all on public.card_billing to service_role'; end if; end $$;
do $$ begin if to_regclass('public.card_billing') is not null then execute 'revoke all on public.card_billing from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_api_jobs') is not null then execute 'alter table public.ceyo_api_jobs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_api_jobs') is not null then execute 'revoke all on public.ceyo_api_jobs from anon'; execute 'grant all on public.ceyo_api_jobs to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.ceyo_api_jobs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='ceyo_api_jobs' and policyname='ceyo_api_jobs_owner_select') then
    execute 'create policy ceyo_api_jobs_owner_select on public.ceyo_api_jobs for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy ceyo_api_jobs_owner_select on ceyo_api_jobs: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.ceyo_api_jobs') is not null then execute 'revoke all on public.ceyo_api_jobs from authenticated'; execute 'grant select on public.ceyo_api_jobs to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_api_keys') is not null then execute 'alter table public.ceyo_api_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_api_keys') is not null then execute 'revoke all on public.ceyo_api_keys from anon'; execute 'grant all on public.ceyo_api_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_api_usage') is not null then execute 'alter table public.ceyo_api_usage enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_api_usage') is not null then execute 'revoke all on public.ceyo_api_usage from anon'; execute 'grant all on public.ceyo_api_usage to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.ceyo_api_usage') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='ceyo_api_usage' and policyname='ceyo_api_usage_owner_select') then
    execute 'create policy ceyo_api_usage_owner_select on public.ceyo_api_usage for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy ceyo_api_usage_owner_select on ceyo_api_usage: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.ceyo_api_usage') is not null then execute 'revoke all on public.ceyo_api_usage from authenticated'; execute 'grant select on public.ceyo_api_usage to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_startup_applications') is not null then execute 'alter table public.ceyo_startup_applications enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.ceyo_startup_applications') is not null then execute 'revoke all on public.ceyo_startup_applications from anon'; execute 'grant all on public.ceyo_startup_applications to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.ceyo_startup_applications') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='ceyo_startup_applications' and policyname='ceyo_startup_applications_owner_select') then
    execute 'create policy ceyo_startup_applications_owner_select on public.ceyo_startup_applications for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy ceyo_startup_applications_owner_select on ceyo_startup_applications: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.ceyo_startup_applications') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='ceyo_startup_applications' and policyname='ceyo_startup_applications_owner_insert') then
    execute 'create policy ceyo_startup_applications_owner_insert on public.ceyo_startup_applications for insert to authenticated using (true) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy ceyo_startup_applications_owner_insert on ceyo_startup_applications: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.ceyo_startup_applications') is not null then execute 'revoke all on public.ceyo_startup_applications from authenticated'; execute 'grant select, insert on public.ceyo_startup_applications to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.channel_deliveries') is not null then execute 'alter table public.channel_deliveries enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.channel_deliveries') is not null then execute 'revoke all on public.channel_deliveries from anon'; execute 'grant all on public.channel_deliveries to service_role'; end if; end $$;
do $$ begin if to_regclass('public.channel_deliveries') is not null then execute 'revoke all on public.channel_deliveries from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.channel_identities') is not null then execute 'alter table public.channel_identities enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.channel_identities') is not null then execute 'revoke all on public.channel_identities from anon'; execute 'grant all on public.channel_identities to service_role'; end if; end $$;
do $$ begin if to_regclass('public.channel_identities') is not null then execute 'revoke all on public.channel_identities from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.channel_pairings') is not null then execute 'alter table public.channel_pairings enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.channel_pairings') is not null then execute 'revoke all on public.channel_pairings from anon'; execute 'grant all on public.channel_pairings to service_role'; end if; end $$;
do $$ begin if to_regclass('public.channel_pairings') is not null then execute 'revoke all on public.channel_pairings from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.computer_events') is not null then execute 'alter table public.computer_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.computer_events') is not null then execute 'revoke all on public.computer_events from anon'; execute 'grant all on public.computer_events to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.computer_events') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='computer_events' and policyname='computer_events_owner_select') then
    execute 'create policy computer_events_owner_select on public.computer_events for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy computer_events_owner_select on computer_events: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.computer_events') is not null then execute 'revoke all on public.computer_events from authenticated'; execute 'grant select on public.computer_events to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.computer_memory') is not null then execute 'alter table public.computer_memory enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.computer_memory') is not null then execute 'revoke all on public.computer_memory from anon'; execute 'grant all on public.computer_memory to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.computer_memory') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='computer_memory' and policyname='computer_memory_owner_select') then
    execute 'create policy computer_memory_owner_select on public.computer_memory for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy computer_memory_owner_select on computer_memory: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.computer_memory') is not null then execute 'revoke all on public.computer_memory from authenticated'; execute 'grant select on public.computer_memory to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.computer_tasks') is not null then execute 'alter table public.computer_tasks enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.computer_tasks') is not null then execute 'revoke all on public.computer_tasks from anon'; execute 'grant all on public.computer_tasks to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.computer_tasks') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='computer_tasks' and policyname='computer_tasks_owner_select') then
    execute 'create policy computer_tasks_owner_select on public.computer_tasks for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy computer_tasks_owner_select on computer_tasks: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.computer_tasks') is not null then execute 'revoke all on public.computer_tasks from authenticated'; execute 'grant select on public.computer_tasks to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.content_reports') is not null then execute 'alter table public.content_reports enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.content_reports') is not null then execute 'revoke all on public.content_reports from anon'; execute 'grant all on public.content_reports to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.content_reports') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='content_reports' and policyname='content_reports_owner_select') then
    execute 'create policy content_reports_owner_select on public.content_reports for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy content_reports_owner_select on content_reports: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.content_reports') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='content_reports' and policyname='content_reports_owner_insert') then
    execute 'create policy content_reports_owner_insert on public.content_reports for insert to authenticated using (true) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy content_reports_owner_insert on content_reports: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.content_reports') is not null then execute 'revoke all on public.content_reports from authenticated'; execute 'grant select, insert on public.content_reports to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.contest_participants') is not null then execute 'alter table public.contest_participants enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.contest_participants') is not null then execute 'revoke all on public.contest_participants from anon'; execute 'grant all on public.contest_participants to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.contest_participants') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='contest_participants' and policyname='contest_participants_owner_select') then
    execute 'create policy contest_participants_owner_select on public.contest_participants for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy contest_participants_owner_select on contest_participants: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.contest_participants') is not null then execute 'revoke all on public.contest_participants from authenticated'; execute 'grant select on public.contest_participants to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.contest_referrals') is not null then execute 'alter table public.contest_referrals enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.contest_referrals') is not null then execute 'revoke all on public.contest_referrals from anon'; execute 'grant all on public.contest_referrals to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.contest_referrals') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='contest_referrals' and policyname='contest_referrals_owner_select') then
    execute 'create policy contest_referrals_owner_select on public.contest_referrals for select to authenticated using (referrer_user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy contest_referrals_owner_select on contest_referrals: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.contest_referrals') is not null then execute 'revoke all on public.contest_referrals from authenticated'; execute 'grant select on public.contest_referrals to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.control_commands') is not null then execute 'alter table public.control_commands enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.control_commands') is not null then execute 'revoke all on public.control_commands from anon'; execute 'grant all on public.control_commands to service_role'; end if; end $$;
do $$ begin if to_regclass('public.control_devices') is not null then execute 'alter table public.control_devices enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.control_devices') is not null then execute 'revoke all on public.control_devices from anon'; execute 'grant all on public.control_devices to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.control_devices') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='control_devices' and policyname='control_devices_owner_select') then
    execute 'create policy control_devices_owner_select on public.control_devices for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy control_devices_owner_select on control_devices: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.control_devices') is not null then execute 'revoke all on public.control_devices from authenticated'; execute 'grant select on public.control_devices to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.control_pairings') is not null then execute 'alter table public.control_pairings enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.control_pairings') is not null then execute 'revoke all on public.control_pairings from anon'; execute 'grant all on public.control_pairings to service_role'; end if; end $$;
do $$ begin if to_regclass('public.control_pairings') is not null then execute 'revoke all on public.control_pairings from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.conversations') is not null then execute 'alter table public.conversations enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.conversations') is not null then execute 'revoke all on public.conversations from anon'; execute 'grant all on public.conversations to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.conversations') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='conversations' and policyname='conversations_owner_all') then
    execute 'create policy conversations_owner_all on public.conversations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy conversations_owner_all on conversations: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.conversations') is not null then execute 'revoke all on public.conversations from authenticated'; execute 'grant select, insert, update, delete on public.conversations to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.credit_transactions') is not null then execute 'alter table public.credit_transactions enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.credit_transactions') is not null then execute 'revoke all on public.credit_transactions from anon'; execute 'grant all on public.credit_transactions to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.credit_transactions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='credit_transactions' and policyname='credit_transactions_owner_select') then
    execute 'create policy credit_transactions_owner_select on public.credit_transactions for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy credit_transactions_owner_select on credit_transactions: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.credit_transactions') is not null then execute 'revoke all on public.credit_transactions from authenticated'; execute 'grant select on public.credit_transactions to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.desktop_commands') is not null then execute 'alter table public.desktop_commands enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.desktop_commands') is not null then execute 'revoke all on public.desktop_commands from anon'; execute 'grant all on public.desktop_commands to service_role'; end if; end $$;
do $$ begin if to_regclass('public.desktop_devices') is not null then execute 'alter table public.desktop_devices enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.desktop_devices') is not null then execute 'revoke all on public.desktop_devices from anon'; execute 'grant all on public.desktop_devices to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.desktop_devices') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='desktop_devices' and policyname='desktop_devices_owner_select') then
    execute 'create policy desktop_devices_owner_select on public.desktop_devices for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy desktop_devices_owner_select on desktop_devices: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.desktop_devices') is not null then execute 'revoke all on public.desktop_devices from authenticated'; execute 'grant select on public.desktop_devices to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.desktop_pairing_codes') is not null then execute 'alter table public.desktop_pairing_codes enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.desktop_pairing_codes') is not null then execute 'revoke all on public.desktop_pairing_codes from anon'; execute 'grant all on public.desktop_pairing_codes to service_role'; end if; end $$;
do $$ begin if to_regclass('public.desktop_pairing_codes') is not null then execute 'revoke all on public.desktop_pairing_codes from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dev_deploys') is not null then execute 'alter table public.dev_deploys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dev_deploys') is not null then execute 'revoke all on public.dev_deploys from anon'; execute 'grant all on public.dev_deploys to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.dev_deploys') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='dev_deploys' and policyname='dev_deploys_owner_all') then
    execute 'create policy dev_deploys_owner_all on public.dev_deploys for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy dev_deploys_owner_all on dev_deploys: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.dev_deploys') is not null then execute 'revoke all on public.dev_deploys from authenticated'; execute 'grant select, insert, update, delete on public.dev_deploys to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dev_events') is not null then execute 'alter table public.dev_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dev_events') is not null then execute 'revoke all on public.dev_events from anon'; execute 'grant all on public.dev_events to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.dev_events') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='dev_events' and policyname='dev_events_owner_all') then
    execute 'create policy dev_events_owner_all on public.dev_events for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy dev_events_owner_all on dev_events: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.dev_events') is not null then execute 'revoke all on public.dev_events from authenticated'; execute 'grant select, insert, update, delete on public.dev_events to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dev_projects') is not null then execute 'alter table public.dev_projects enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dev_projects') is not null then execute 'revoke all on public.dev_projects from anon'; execute 'grant all on public.dev_projects to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.dev_projects') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='dev_projects' and policyname='dev_projects_owner_all') then
    execute 'create policy dev_projects_owner_all on public.dev_projects for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy dev_projects_owner_all on dev_projects: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.dev_projects') is not null then execute 'revoke all on public.dev_projects from authenticated'; execute 'grant select, insert, update, delete on public.dev_projects to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dev_runs') is not null then execute 'alter table public.dev_runs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dev_runs') is not null then execute 'revoke all on public.dev_runs from anon'; execute 'grant all on public.dev_runs to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.dev_runs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='dev_runs' and policyname='dev_runs_owner_all') then
    execute 'create policy dev_runs_owner_all on public.dev_runs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy dev_runs_owner_all on dev_runs: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.dev_runs') is not null then execute 'revoke all on public.dev_runs from authenticated'; execute 'grant select, insert, update, delete on public.dev_runs to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dev_tasks') is not null then execute 'alter table public.dev_tasks enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dev_tasks') is not null then execute 'revoke all on public.dev_tasks from anon'; execute 'grant all on public.dev_tasks to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.dev_tasks') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='dev_tasks' and policyname='dev_tasks_owner_all') then
    execute 'create policy dev_tasks_owner_all on public.dev_tasks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy dev_tasks_owner_all on dev_tasks: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.dev_tasks') is not null then execute 'revoke all on public.dev_tasks from authenticated'; execute 'grant select, insert, update, delete on public.dev_tasks to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dodo_orders') is not null then execute 'alter table public.dodo_orders enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dodo_orders') is not null then execute 'revoke all on public.dodo_orders from anon'; execute 'grant all on public.dodo_orders to service_role'; end if; end $$;
do $$ begin if to_regclass('public.dodo_orders') is not null then execute 'revoke all on public.dodo_orders from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.dodo_products') is not null then execute 'alter table public.dodo_products enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.dodo_products') is not null then execute 'revoke all on public.dodo_products from anon'; execute 'grant all on public.dodo_products to service_role'; end if; end $$;
do $$ begin if to_regclass('public.dodo_products') is not null then execute 'revoke all on public.dodo_products from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.free_video_call_daily_usage') is not null then execute 'alter table public.free_video_call_daily_usage enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.free_video_call_daily_usage') is not null then execute 'revoke all on public.free_video_call_daily_usage from anon'; execute 'grant all on public.free_video_call_daily_usage to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.free_video_call_daily_usage') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='free_video_call_daily_usage' and policyname='free_video_call_daily_usage_owner_select') then
    execute 'create policy free_video_call_daily_usage_owner_select on public.free_video_call_daily_usage for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy free_video_call_daily_usage_owner_select on free_video_call_daily_usage: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.free_video_call_daily_usage') is not null then execute 'revoke all on public.free_video_call_daily_usage from authenticated'; execute 'grant select on public.free_video_call_daily_usage to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.freestyle_keys') is not null then execute 'alter table public.freestyle_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.freestyle_keys') is not null then execute 'revoke all on public.freestyle_keys from anon'; execute 'grant all on public.freestyle_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.freestyle_keys') is not null then execute 'revoke all on public.freestyle_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.generated_sites') is not null then execute 'alter table public.generated_sites enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.generated_sites') is not null then execute 'revoke all on public.generated_sites from anon'; execute 'grant all on public.generated_sites to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.generated_sites') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='generated_sites' and policyname='generated_sites_owner_all') then
    execute 'create policy generated_sites_owner_all on public.generated_sites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy generated_sites_owner_all on generated_sites: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.generated_sites') is not null then execute 'revoke all on public.generated_sites from authenticated'; execute 'grant select, insert, update, delete on public.generated_sites to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.gift_cards') is not null then execute 'alter table public.gift_cards enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.gift_cards') is not null then execute 'revoke all on public.gift_cards from anon'; execute 'grant all on public.gift_cards to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.gift_cards') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='gift_cards' and policyname='gift_cards_owner_select') then
    execute 'create policy gift_cards_owner_select on public.gift_cards for select to authenticated using (purchaser_id = auth.uid() or redeemed_by = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy gift_cards_owner_select on gift_cards: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.gift_cards') is not null then execute 'revoke all on public.gift_cards from authenticated'; execute 'grant select on public.gift_cards to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.image_generations') is not null then execute 'alter table public.image_generations enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.image_generations') is not null then execute 'revoke all on public.image_generations from anon'; execute 'grant all on public.image_generations to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.image_generations') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='image_generations' and policyname='image_generations_owner_select') then
    execute 'create policy image_generations_owner_select on public.image_generations for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy image_generations_owner_select on image_generations: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.image_generations') is not null then execute 'revoke all on public.image_generations from authenticated'; execute 'grant select on public.image_generations to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.image_models') is not null then execute 'alter table public.image_models enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.image_models') is not null then execute 'revoke all on public.image_models from anon'; execute 'grant all on public.image_models to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.image_models') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='image_models' and policyname='image_models_read_active') then
    execute 'create policy image_models_read_active on public.image_models for select to authenticated using (coalesce(is_active, true))';
  end if;
exception when others then raise notice 'SKIPPED policy image_models_read_active on image_models: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.image_models') is not null then execute 'revoke insert, update, delete on public.image_models from authenticated'; execute 'grant select on public.image_models to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.image_provider_keys') is not null then execute 'alter table public.image_provider_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.image_provider_keys') is not null then execute 'revoke all on public.image_provider_keys from anon'; execute 'grant all on public.image_provider_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.image_provider_keys') is not null then execute 'revoke all on public.image_provider_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.kashier_orders') is not null then execute 'alter table public.kashier_orders enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.kashier_orders') is not null then execute 'revoke all on public.kashier_orders from anon'; execute 'grant all on public.kashier_orders to service_role'; end if; end $$;
do $$ begin if to_regclass('public.kashier_orders') is not null then execute 'revoke all on public.kashier_orders from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.long_run_events') is not null then execute 'alter table public.long_run_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.long_run_events') is not null then execute 'revoke all on public.long_run_events from anon'; execute 'grant all on public.long_run_events to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.long_run_events') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='long_run_events' and policyname='long_run_events_owner_select') then
    execute 'create policy long_run_events_owner_select on public.long_run_events for select to authenticated using (false)';
  end if;
exception when others then raise notice 'SKIPPED policy long_run_events_owner_select on long_run_events: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.long_run_events') is not null then execute 'revoke all on public.long_run_events from authenticated'; execute 'grant select on public.long_run_events to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.long_runs') is not null then execute 'alter table public.long_runs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.long_runs') is not null then execute 'revoke all on public.long_runs from anon'; execute 'grant all on public.long_runs to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.long_runs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='long_runs' and policyname='long_runs_owner_select') then
    execute 'create policy long_runs_owner_select on public.long_runs for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy long_runs_owner_select on long_runs: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.long_runs') is not null then execute 'revoke all on public.long_runs from authenticated'; execute 'grant select on public.long_runs to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.mail_messages') is not null then execute 'alter table public.mail_messages enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.mail_messages') is not null then execute 'revoke all on public.mail_messages from anon'; execute 'grant all on public.mail_messages to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.mail_messages') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='mail_messages' and policyname='mail_messages_owner_all') then
    execute 'create policy mail_messages_owner_all on public.mail_messages for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy mail_messages_owner_all on mail_messages: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.mail_messages') is not null then execute 'revoke all on public.mail_messages from authenticated'; execute 'grant select, insert, update, delete on public.mail_messages to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.manus_keys') is not null then execute 'alter table public.manus_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.manus_keys') is not null then execute 'revoke all on public.manus_keys from anon'; execute 'grant all on public.manus_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.manus_keys') is not null then execute 'revoke all on public.manus_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.mcp_call_log') is not null then execute 'alter table public.mcp_call_log enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.mcp_call_log') is not null then execute 'revoke all on public.mcp_call_log from anon'; execute 'grant all on public.mcp_call_log to service_role'; end if; end $$;
do $$ begin if to_regclass('public.mcp_call_log') is not null then execute 'revoke all on public.mcp_call_log from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.mcp_connections') is not null then execute 'alter table public.mcp_connections enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.mcp_connections') is not null then execute 'revoke all on public.mcp_connections from anon'; execute 'grant all on public.mcp_connections to service_role'; end if; end $$;
do $$ begin if to_regclass('public.mcp_connections') is not null then execute 'revoke all on public.mcp_connections from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.mcp_oauth_states') is not null then execute 'alter table public.mcp_oauth_states enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.mcp_oauth_states') is not null then execute 'revoke all on public.mcp_oauth_states from anon'; execute 'grant all on public.mcp_oauth_states to service_role'; end if; end $$;
do $$ begin if to_regclass('public.mcp_oauth_states') is not null then execute 'revoke all on public.mcp_oauth_states from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.mcp_tool_approvals') is not null then execute 'alter table public.mcp_tool_approvals enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.mcp_tool_approvals') is not null then execute 'revoke all on public.mcp_tool_approvals from anon'; execute 'grant all on public.mcp_tool_approvals to service_role'; end if; end $$;
do $$ begin if to_regclass('public.mcp_tool_approvals') is not null then execute 'revoke all on public.mcp_tool_approvals from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.messages') is not null then execute 'alter table public.messages enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.messages') is not null then execute 'revoke all on public.messages from anon'; execute 'grant all on public.messages to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.messages') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='messages' and policyname='messages_owner_all') then
    execute 'create policy messages_owner_all on public.messages for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy messages_owner_all on messages: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.messages') is not null then execute 'revoke all on public.messages from authenticated'; execute 'grant select, insert, update, delete on public.messages to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.morning_record_deliveries') is not null then execute 'alter table public.morning_record_deliveries enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.morning_record_deliveries') is not null then execute 'revoke all on public.morning_record_deliveries from anon'; execute 'grant all on public.morning_record_deliveries to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.morning_record_deliveries') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='morning_record_deliveries' and policyname='morning_record_deliveries_owner_select') then
    execute 'create policy morning_record_deliveries_owner_select on public.morning_record_deliveries for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy morning_record_deliveries_owner_select on morning_record_deliveries: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.morning_record_deliveries') is not null then execute 'revoke all on public.morning_record_deliveries from authenticated'; execute 'grant select on public.morning_record_deliveries to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.native_push_tokens') is not null then execute 'alter table public.native_push_tokens enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.native_push_tokens') is not null then execute 'revoke all on public.native_push_tokens from anon'; execute 'grant all on public.native_push_tokens to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.native_push_tokens') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='native_push_tokens' and policyname='native_push_tokens_owner_all') then
    execute 'create policy native_push_tokens_owner_all on public.native_push_tokens for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy native_push_tokens_owner_all on native_push_tokens: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.native_push_tokens') is not null then execute 'revoke all on public.native_push_tokens from authenticated'; execute 'grant select, insert, update, delete on public.native_push_tokens to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.native_voice_devices') is not null then execute 'alter table public.native_voice_devices enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.native_voice_devices') is not null then execute 'revoke all on public.native_voice_devices from anon'; execute 'grant all on public.native_voice_devices to service_role'; end if; end $$;
do $$ begin if to_regclass('public.native_voice_devices') is not null then execute 'revoke all on public.native_voice_devices from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.page_views') is not null then execute 'alter table public.page_views enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.page_views') is not null then execute 'revoke all on public.page_views from anon'; execute 'grant all on public.page_views to service_role'; end if; end $$;
do $$ begin if to_regclass('public.page_views') is not null then execute 'revoke all on public.page_views from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.payment_events') is not null then execute 'alter table public.payment_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.payment_events') is not null then execute 'revoke all on public.payment_events from anon'; execute 'grant all on public.payment_events to service_role'; end if; end $$;
do $$ begin if to_regclass('public.payment_events') is not null then execute 'revoke all on public.payment_events from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.payment_orders') is not null then execute 'alter table public.payment_orders enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.payment_orders') is not null then execute 'revoke all on public.payment_orders from anon'; execute 'grant all on public.payment_orders to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.payment_orders') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='payment_orders' and policyname='payment_orders_owner_select') then
    execute 'create policy payment_orders_owner_select on public.payment_orders for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy payment_orders_owner_select on payment_orders: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.payment_orders') is not null then execute 'revoke all on public.payment_orders from authenticated'; execute 'grant select on public.payment_orders to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.pending_video_jobs') is not null then execute 'alter table public.pending_video_jobs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.pending_video_jobs') is not null then execute 'revoke all on public.pending_video_jobs from anon'; execute 'grant all on public.pending_video_jobs to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.pending_video_jobs') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='pending_video_jobs' and policyname='pending_video_jobs_owner_select') then
    execute 'create policy pending_video_jobs_owner_select on public.pending_video_jobs for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy pending_video_jobs_owner_select on pending_video_jobs: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.pending_video_jobs') is not null then execute 'revoke all on public.pending_video_jobs from authenticated'; execute 'grant select on public.pending_video_jobs to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.people_blocks') is not null then execute 'alter table public.people_blocks enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_blocks') is not null then execute 'revoke all on public.people_blocks from anon'; execute 'grant all on public.people_blocks to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_group_invites') is not null then execute 'alter table public.people_group_invites enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_group_invites') is not null then execute 'revoke all on public.people_group_invites from anon'; execute 'grant all on public.people_group_invites to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_group_join_requests') is not null then execute 'alter table public.people_group_join_requests enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_group_join_requests') is not null then execute 'revoke all on public.people_group_join_requests from anon'; execute 'grant all on public.people_group_join_requests to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_messages') is not null then execute 'alter table public.people_messages enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_messages') is not null then execute 'revoke all on public.people_messages from anon'; execute 'grant all on public.people_messages to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_reactions') is not null then execute 'alter table public.people_reactions enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_reactions') is not null then execute 'revoke all on public.people_reactions from anon'; execute 'grant all on public.people_reactions to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_thread_bots') is not null then execute 'alter table public.people_thread_bots enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_thread_bots') is not null then execute 'revoke all on public.people_thread_bots from anon'; execute 'grant all on public.people_thread_bots to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_thread_members') is not null then execute 'alter table public.people_thread_members enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_thread_members') is not null then execute 'revoke all on public.people_thread_members from anon'; execute 'grant all on public.people_thread_members to service_role'; end if; end $$;
do $$ begin if to_regclass('public.people_threads') is not null then execute 'alter table public.people_threads enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.people_threads') is not null then execute 'revoke all on public.people_threads from anon'; execute 'grant all on public.people_threads to service_role'; end if; end $$;
do $$ begin if to_regclass('public.phone_calls') is not null then execute 'alter table public.phone_calls enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.phone_calls') is not null then execute 'revoke all on public.phone_calls from anon'; execute 'grant all on public.phone_calls to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.phone_calls') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='phone_calls' and policyname='phone_calls_owner_select') then
    execute 'create policy phone_calls_owner_select on public.phone_calls for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy phone_calls_owner_select on phone_calls: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.phone_calls') is not null then execute 'revoke all on public.phone_calls from authenticated'; execute 'grant select on public.phone_calls to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.phone_numbers') is not null then execute 'alter table public.phone_numbers enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.phone_numbers') is not null then execute 'revoke all on public.phone_numbers from anon'; execute 'grant all on public.phone_numbers to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.phone_numbers') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='phone_numbers' and policyname='phone_numbers_owner_select') then
    execute 'create policy phone_numbers_owner_select on public.phone_numbers for select to authenticated using (owner_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy phone_numbers_owner_select on phone_numbers: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.phone_numbers') is not null then execute 'revoke all on public.phone_numbers from authenticated'; execute 'grant select on public.phone_numbers to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.pipedream_accounts') is not null then execute 'alter table public.pipedream_accounts enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.pipedream_accounts') is not null then execute 'revoke all on public.pipedream_accounts from anon'; execute 'grant all on public.pipedream_accounts to service_role'; end if; end $$;
do $$ begin if to_regclass('public.pipedream_accounts') is not null then execute 'revoke all on public.pipedream_accounts from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.pipedream_tool_settings') is not null then execute 'alter table public.pipedream_tool_settings enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.pipedream_tool_settings') is not null then execute 'revoke all on public.pipedream_tool_settings from anon'; execute 'grant all on public.pipedream_tool_settings to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.pipedream_tool_settings') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='pipedream_tool_settings' and policyname='pipedream_tool_settings_owner_all') then
    execute 'create policy pipedream_tool_settings_owner_all on public.pipedream_tool_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy pipedream_tool_settings_owner_all on pipedream_tool_settings: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.pipedream_tool_settings') is not null then execute 'revoke all on public.pipedream_tool_settings from authenticated'; execute 'grant select, insert, update, delete on public.pipedream_tool_settings to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_app_api_keys') is not null then execute 'alter table public.platform_app_api_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_app_api_keys') is not null then execute 'revoke all on public.platform_app_api_keys from anon'; execute 'grant all on public.platform_app_api_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_app_api_keys') is not null then execute 'revoke all on public.platform_app_api_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_apps') is not null then execute 'alter table public.platform_apps enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_apps') is not null then execute 'revoke all on public.platform_apps from anon'; execute 'grant all on public.platform_apps to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_apps') is not null then execute 'revoke all on public.platform_apps from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_audit_events') is not null then execute 'alter table public.platform_audit_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_audit_events') is not null then execute 'revoke all on public.platform_audit_events from anon'; execute 'grant all on public.platform_audit_events to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_audit_events') is not null then execute 'revoke all on public.platform_audit_events from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_oauth_codes') is not null then execute 'alter table public.platform_oauth_codes enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_oauth_codes') is not null then execute 'revoke all on public.platform_oauth_codes from anon'; execute 'grant all on public.platform_oauth_codes to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_oauth_codes') is not null then execute 'revoke all on public.platform_oauth_codes from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_oauth_tokens') is not null then execute 'alter table public.platform_oauth_tokens enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_oauth_tokens') is not null then execute 'revoke all on public.platform_oauth_tokens from anon'; execute 'grant all on public.platform_oauth_tokens to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_oauth_tokens') is not null then execute 'revoke all on public.platform_oauth_tokens from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_rate_windows') is not null then execute 'alter table public.platform_rate_windows enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_rate_windows') is not null then execute 'revoke all on public.platform_rate_windows from anon'; execute 'grant all on public.platform_rate_windows to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_rate_windows') is not null then execute 'revoke all on public.platform_rate_windows from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.platform_usage_logs') is not null then execute 'alter table public.platform_usage_logs enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.platform_usage_logs') is not null then execute 'revoke all on public.platform_usage_logs from anon'; execute 'grant all on public.platform_usage_logs to service_role'; end if; end $$;
do $$ begin if to_regclass('public.platform_usage_logs') is not null then execute 'revoke all on public.platform_usage_logs from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.profiles') is not null then execute 'alter table public.profiles enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.profiles') is not null then execute 'revoke all on public.profiles from anon'; execute 'grant all on public.profiles to service_role'; end if; end $$;
do $$ begin if to_regclass('public.provider_api_keys') is not null then execute 'alter table public.provider_api_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.provider_api_keys') is not null then execute 'revoke all on public.provider_api_keys from anon'; execute 'grant all on public.provider_api_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.provider_api_keys') is not null then execute 'revoke all on public.provider_api_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.referral_events') is not null then execute 'alter table public.referral_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.referral_events') is not null then execute 'revoke all on public.referral_events from anon'; execute 'grant all on public.referral_events to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.referral_events') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='referral_events' and policyname='referral_events_owner_select') then
    execute 'create policy referral_events_owner_select on public.referral_events for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy referral_events_owner_select on referral_events: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.referral_events') is not null then execute 'revoke all on public.referral_events from authenticated'; execute 'grant select on public.referral_events to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.referral_marketers') is not null then execute 'alter table public.referral_marketers enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.referral_marketers') is not null then execute 'revoke all on public.referral_marketers from anon'; execute 'grant all on public.referral_marketers to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.referral_marketers') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='referral_marketers' and policyname='referral_marketers_owner_select') then
    execute 'create policy referral_marketers_owner_select on public.referral_marketers for select to authenticated using (owner_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy referral_marketers_owner_select on referral_marketers: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.referral_marketers') is not null then execute 'revoke all on public.referral_marketers from authenticated'; execute 'grant select on public.referral_marketers to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.service_keys') is not null then execute 'alter table public.service_keys enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.service_keys') is not null then execute 'revoke all on public.service_keys from anon'; execute 'grant all on public.service_keys to service_role'; end if; end $$;
do $$ begin if to_regclass('public.service_keys') is not null then execute 'revoke all on public.service_keys from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.skills') is not null then execute 'alter table public.skills enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.skills') is not null then execute 'revoke all on public.skills from anon'; execute 'grant all on public.skills to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.skills') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='skills' and policyname='skills_owner_all') then
    execute 'create policy skills_owner_all on public.skills for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy skills_owner_all on skills: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.skills') is not null then execute 'revoke all on public.skills from authenticated'; execute 'grant select, insert, update, delete on public.skills to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.slo_events') is not null then execute 'alter table public.slo_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.slo_events') is not null then execute 'revoke all on public.slo_events from anon'; execute 'grant all on public.slo_events to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.slo_events') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='slo_events' and policyname='slo_events_owner_select') then
    execute 'create policy slo_events_owner_select on public.slo_events for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy slo_events_owner_select on slo_events: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.slo_events') is not null then execute 'revoke all on public.slo_events from authenticated'; execute 'grant select on public.slo_events to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.subscriptions') is not null then execute 'alter table public.subscriptions enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.subscriptions') is not null then execute 'revoke all on public.subscriptions from anon'; execute 'grant all on public.subscriptions to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.subscriptions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='subscriptions' and policyname='subscriptions_owner_select') then
    execute 'create policy subscriptions_owner_select on public.subscriptions for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy subscriptions_owner_select on subscriptions: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.subscriptions') is not null then execute 'revoke all on public.subscriptions from authenticated'; execute 'grant select on public.subscriptions to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.team_agent_events') is not null then execute 'alter table public.team_agent_events enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.team_agent_events') is not null then execute 'revoke all on public.team_agent_events from anon'; execute 'grant all on public.team_agent_events to service_role'; end if; end $$;
do $$ begin if to_regclass('public.team_agent_events') is not null then execute 'revoke all on public.team_agent_events from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.team_agents') is not null then execute 'alter table public.team_agents enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.team_agents') is not null then execute 'revoke all on public.team_agents from anon'; execute 'grant all on public.team_agents to service_role'; end if; end $$;
do $$ begin if to_regclass('public.team_agents') is not null then execute 'revoke all on public.team_agents from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.team_runner_secrets') is not null then execute 'alter table public.team_runner_secrets enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.team_runner_secrets') is not null then execute 'revoke all on public.team_runner_secrets from anon'; execute 'grant all on public.team_runner_secrets to service_role'; end if; end $$;
do $$ begin if to_regclass('public.team_runner_secrets') is not null then execute 'revoke all on public.team_runner_secrets from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.team_task_items') is not null then execute 'alter table public.team_task_items enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.team_task_items') is not null then execute 'revoke all on public.team_task_items from anon'; execute 'grant all on public.team_task_items to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.team_task_items') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='team_task_items' and policyname='team_task_items_owner_select') then
    execute 'create policy team_task_items_owner_select on public.team_task_items for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy team_task_items_owner_select on team_task_items: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.team_task_items') is not null then execute 'revoke all on public.team_task_items from authenticated'; execute 'grant select on public.team_task_items to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.team_tasks') is not null then execute 'alter table public.team_tasks enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.team_tasks') is not null then execute 'revoke all on public.team_tasks from anon'; execute 'grant all on public.team_tasks to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.team_tasks') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='team_tasks' and policyname='team_tasks_owner_select') then
    execute 'create policy team_tasks_owner_select on public.team_tasks for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy team_tasks_owner_select on team_tasks: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.team_tasks') is not null then execute 'revoke all on public.team_tasks from authenticated'; execute 'grant select on public.team_tasks to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.team_workspaces') is not null then execute 'alter table public.team_workspaces enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.team_workspaces') is not null then execute 'revoke all on public.team_workspaces from anon'; execute 'grant all on public.team_workspaces to service_role'; end if; end $$;
do $$ begin if to_regclass('public.team_workspaces') is not null then execute 'revoke all on public.team_workspaces from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.telegram_inbox') is not null then execute 'alter table public.telegram_inbox enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.telegram_inbox') is not null then execute 'revoke all on public.telegram_inbox from anon'; execute 'grant all on public.telegram_inbox to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.telegram_inbox') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='telegram_inbox' and policyname='telegram_inbox_owner_select') then
    execute 'create policy telegram_inbox_owner_select on public.telegram_inbox for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy telegram_inbox_owner_select on telegram_inbox: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.telegram_inbox') is not null then execute 'revoke all on public.telegram_inbox from authenticated'; execute 'grant select on public.telegram_inbox to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.telegram_operators') is not null then execute 'alter table public.telegram_operators enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.telegram_operators') is not null then execute 'revoke all on public.telegram_operators from anon'; execute 'grant all on public.telegram_operators to service_role'; end if; end $$;
do $$ begin if to_regclass('public.telegram_operators') is not null then execute 'revoke all on public.telegram_operators from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.telephony_settings') is not null then execute 'alter table public.telephony_settings enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.telephony_settings') is not null then execute 'revoke all on public.telephony_settings from anon'; execute 'grant all on public.telephony_settings to service_role'; end if; end $$;
do $$ begin if to_regclass('public.telephony_settings') is not null then execute 'revoke all on public.telephony_settings from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.trial_notifications') is not null then execute 'alter table public.trial_notifications enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.trial_notifications') is not null then execute 'revoke all on public.trial_notifications from anon'; execute 'grant all on public.trial_notifications to service_role'; end if; end $$;
do $$ begin if to_regclass('public.trial_notifications') is not null then execute 'revoke all on public.trial_notifications from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.trial_token_usage') is not null then execute 'alter table public.trial_token_usage enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.trial_token_usage') is not null then execute 'revoke all on public.trial_token_usage from anon'; execute 'grant all on public.trial_token_usage to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.trial_token_usage') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='trial_token_usage' and policyname='trial_token_usage_owner_select') then
    execute 'create policy trial_token_usage_owner_select on public.trial_token_usage for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy trial_token_usage_owner_select on trial_token_usage: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.trial_token_usage') is not null then execute 'revoke all on public.trial_token_usage from authenticated'; execute 'grant select on public.trial_token_usage to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.usage_rates') is not null then execute 'alter table public.usage_rates enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.usage_rates') is not null then execute 'revoke all on public.usage_rates from anon'; execute 'grant all on public.usage_rates to service_role'; end if; end $$;
do $$ begin if to_regclass('public.usage_rates') is not null then execute 'revoke all on public.usage_rates from authenticated'; end if; end $$;
do $$ begin if to_regclass('public.usage_turns') is not null then execute 'alter table public.usage_turns enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.usage_turns') is not null then execute 'revoke all on public.usage_turns from anon'; execute 'grant all on public.usage_turns to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.usage_turns') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='usage_turns' and policyname='usage_turns_owner_select') then
    execute 'create policy usage_turns_owner_select on public.usage_turns for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy usage_turns_owner_select on usage_turns: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.usage_turns') is not null then execute 'revoke all on public.usage_turns from authenticated'; execute 'grant select on public.usage_turns to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.user_memory_entries') is not null then execute 'alter table public.user_memory_entries enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.user_memory_entries') is not null then execute 'revoke all on public.user_memory_entries from anon'; execute 'grant all on public.user_memory_entries to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.user_memory_entries') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='user_memory_entries' and policyname='user_memory_entries_owner_all') then
    execute 'create policy user_memory_entries_owner_all on public.user_memory_entries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy user_memory_entries_owner_all on user_memory_entries: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.user_memory_entries') is not null then execute 'revoke all on public.user_memory_entries from authenticated'; execute 'grant select, insert, update, delete on public.user_memory_entries to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.user_roles') is not null then execute 'alter table public.user_roles enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.user_roles') is not null then execute 'revoke all on public.user_roles from anon'; execute 'grant all on public.user_roles to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.user_roles') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='user_roles' and policyname='user_roles_owner_select') then
    execute 'create policy user_roles_owner_select on public.user_roles for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy user_roles_owner_select on user_roles: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.user_roles') is not null then execute 'revoke all on public.user_roles from authenticated'; execute 'grant select on public.user_roles to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.user_settings') is not null then execute 'alter table public.user_settings enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.user_settings') is not null then execute 'revoke all on public.user_settings from anon'; execute 'grant all on public.user_settings to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.user_settings') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='user_settings' and policyname='user_settings_owner_all') then
    execute 'create policy user_settings_owner_all on public.user_settings for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy user_settings_owner_all on user_settings: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.user_settings') is not null then execute 'revoke all on public.user_settings from authenticated'; execute 'grant select, insert, update, delete on public.user_settings to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.vault_items') is not null then execute 'alter table public.vault_items enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.vault_items') is not null then execute 'revoke all on public.vault_items from anon'; execute 'grant all on public.vault_items to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.vault_items') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='vault_items' and policyname='vault_items_owner_all') then
    execute 'create policy vault_items_owner_all on public.vault_items for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy vault_items_owner_all on vault_items: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.vault_items') is not null then execute 'revoke all on public.vault_items from authenticated'; execute 'grant select, insert, update, delete on public.vault_items to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.video_models') is not null then execute 'alter table public.video_models enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.video_models') is not null then execute 'revoke all on public.video_models from anon'; execute 'grant all on public.video_models to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.video_models') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='video_models' and policyname='video_models_read_active') then
    execute 'create policy video_models_read_active on public.video_models for select to authenticated using (coalesce(is_active, true))';
  end if;
exception when others then raise notice 'SKIPPED policy video_models_read_active on video_models: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.video_models') is not null then execute 'revoke insert, update, delete on public.video_models from authenticated'; execute 'grant select on public.video_models to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.voice_call_sessions') is not null then execute 'alter table public.voice_call_sessions enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.voice_call_sessions') is not null then execute 'revoke all on public.voice_call_sessions from anon'; execute 'grant all on public.voice_call_sessions to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.voice_call_sessions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='voice_call_sessions' and policyname='voice_call_sessions_owner_select') then
    execute 'create policy voice_call_sessions_owner_select on public.voice_call_sessions for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy voice_call_sessions_owner_select on voice_call_sessions: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.voice_call_sessions') is not null then execute 'revoke all on public.voice_call_sessions from authenticated'; execute 'grant select on public.voice_call_sessions to authenticated'; end if; end $$;
-- wallet_operations: LEFT UNTOUCHED on purpose (live-only wallet; see audit). Verify file reports its RLS/grants.
do $$ begin if to_regclass('public.whatsapp_links') is not null then execute 'alter table public.whatsapp_links enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.whatsapp_links') is not null then execute 'revoke all on public.whatsapp_links from anon'; execute 'grant all on public.whatsapp_links to service_role'; end if; end $$;
do $$ begin
  if to_regclass('public.whatsapp_links') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='whatsapp_links' and policyname='whatsapp_links_owner_select') then
    execute 'create policy whatsapp_links_owner_select on public.whatsapp_links for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy whatsapp_links_owner_select on whatsapp_links: %', sqlerrm;
end $$;
do $$ begin if to_regclass('public.whatsapp_links') is not null then execute 'revoke all on public.whatsapp_links from authenticated'; execute 'grant select on public.whatsapp_links to authenticated'; end if; end $$;
do $$ begin if to_regclass('public.workspace_members') is not null then execute 'alter table public.workspace_members enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.workspace_members') is not null then execute 'revoke all on public.workspace_members from anon'; execute 'grant all on public.workspace_members to service_role'; end if; end $$;
do $$ begin if to_regclass('public.workspaces') is not null then execute 'alter table public.workspaces enable row level security'; end if; end $$;
do $$ begin if to_regclass('public.workspaces') is not null then execute 'revoke all on public.workspaces from anon'; execute 'grant all on public.workspaces to service_role'; end if; end $$;

-- profiles: own row only. Public display/username lookup goes through search_people
-- (security definer) so no cross-user profile read is opened here.
do $$ begin
  if to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_own_select') then
    execute 'create policy profiles_own_select on public.profiles for select to authenticated using (id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy profiles_own_select on profiles: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_own_insert') then
    execute 'create policy profiles_own_insert on public.profiles for insert to authenticated using (true) with check (id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy profiles_own_insert on profiles: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.profiles') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_own_update') then
    execute 'create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy profiles_own_update on profiles: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_blocks') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_blocks' and policyname='people_blocks_own_all') then
    execute 'create policy people_blocks_own_all on public.people_blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy people_blocks_own_all on people_blocks: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_threads') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_threads' and policyname='people_threads_member_select') then
    execute 'create policy people_threads_member_select on public.people_threads for select to authenticated using (creator_id = auth.uid() or public.is_people_member(id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_threads_member_select on people_threads: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_members') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_thread_members' and policyname='people_thread_members_own_select') then
    execute 'create policy people_thread_members_own_select on public.people_thread_members for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy people_thread_members_own_select on people_thread_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_bots') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_thread_bots' and policyname='people_thread_bots_member_select') then
    execute 'create policy people_thread_bots_member_select on public.people_thread_bots for select to authenticated using (public.is_people_member(thread_id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_thread_bots_member_select on people_thread_bots: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_messages' and policyname='people_messages_member_select') then
    execute 'create policy people_messages_member_select on public.people_messages for select to authenticated using (public.is_people_member(thread_id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_messages_member_select on people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_messages' and policyname='people_messages_sender_insert') then
    execute 'create policy people_messages_sender_insert on public.people_messages for insert to authenticated using (true) with check (sender_id = auth.uid() and public.is_people_member(thread_id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_messages_sender_insert on people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_messages' and policyname='people_messages_sender_update') then
    execute 'create policy people_messages_sender_update on public.people_messages for update to authenticated using (sender_id = auth.uid() and public.is_people_member(thread_id)) with check (sender_id = auth.uid() and public.is_people_member(thread_id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_messages_sender_update on people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_messages' and policyname='people_messages_sender_delete') then
    execute 'create policy people_messages_sender_delete on public.people_messages for delete to authenticated using (sender_id = auth.uid() and public.is_people_member(thread_id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_messages_sender_delete on people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_reactions' and policyname='people_reactions_member_select') then
    execute 'create policy people_reactions_member_select on public.people_reactions for select to authenticated using (exists (select 1 from public.people_messages m where m.id = message_id and public.is_people_member(m.thread_id)))';
  end if;
exception when others then raise notice 'SKIPPED policy people_reactions_member_select on people_reactions: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_reactions' and policyname='people_reactions_own_insert') then
    execute 'create policy people_reactions_own_insert on public.people_reactions for insert to authenticated using (true) with check (user_id = auth.uid() and exists (select 1 from public.people_messages m where m.id = message_id and public.is_people_member(m.thread_id)))';
  end if;
exception when others then raise notice 'SKIPPED policy people_reactions_own_insert on people_reactions: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_reactions' and policyname='people_reactions_own_update') then
    execute 'create policy people_reactions_own_update on public.people_reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy people_reactions_own_update on people_reactions: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_reactions' and policyname='people_reactions_own_delete') then
    execute 'create policy people_reactions_own_delete on public.people_reactions for delete to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy people_reactions_own_delete on people_reactions: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_group_join_requests') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='people_group_join_requests' and policyname='people_group_join_requests_visible_select') then
    execute 'create policy people_group_join_requests_visible_select on public.people_group_join_requests for select to authenticated using (user_id = auth.uid() or public.is_people_group_manager(thread_id))';
  end if;
exception when others then raise notice 'SKIPPED policy people_group_join_requests_visible_select on people_group_join_requests: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.bot_group_members') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='bot_group_members' and policyname='bot_group_members_owner_select') then
    execute 'create policy bot_group_members_owner_select on public.bot_group_members for select to authenticated using (exists (select 1 from public.bot_groups g where g.id = group_id and g.owner_id = auth.uid()))';
  end if;
exception when others then raise notice 'SKIPPED policy bot_group_members_owner_select on bot_group_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspaces') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='workspaces' and policyname='workspaces_member_select') then
    execute 'create policy workspaces_member_select on public.workspaces for select to authenticated using (owner_id = auth.uid() or exists (select 1 from public.workspace_members wm where wm.workspace_id = id and wm.user_id = auth.uid()))';
  end if;
exception when others then raise notice 'SKIPPED policy workspaces_member_select on workspaces: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspaces') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='workspaces' and policyname='workspaces_owner_update') then
    execute 'create policy workspaces_owner_update on public.workspaces for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy workspaces_owner_update on workspaces: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspace_members') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='workspace_members' and policyname='workspace_members_visible_select') then
    execute 'create policy workspace_members_visible_select on public.workspace_members for select to authenticated using (user_id = auth.uid() or exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()) or exists (select 1 from public.workspace_members me where me.workspace_id = workspace_id and me.user_id = auth.uid()))';
  end if;
exception when others then raise notice 'SKIPPED policy workspace_members_visible_select on workspace_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspace_members') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='workspace_members' and policyname='workspace_members_owner_write') then
    execute 'create policy workspace_members_owner_write on public.workspace_members for all to authenticated using (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())) with check (exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid()))';
  end if;
exception when others then raise notice 'SKIPPED policy workspace_members_owner_write on workspace_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.control_commands') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='control_commands' and policyname='control_commands_owner_select') then
    execute 'create policy control_commands_owner_select on public.control_commands for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy control_commands_owner_select on control_commands: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.desktop_commands') is not null
     and not exists (select 1 from pg_policies where schemaname='public' and tablename='desktop_commands' and policyname='desktop_commands_owner_select') then
    execute 'create policy desktop_commands_owner_select on public.desktop_commands for select to authenticated using (user_id = auth.uid())';
  end if;
exception when others then raise notice 'SKIPPED policy desktop_commands_owner_select on desktop_commands: %', sqlerrm;
end $$;
-- people_group_invites: no client policy at all (token rows are service/manager-RPC only).
do $$ begin if to_regclass('public.people_group_invites') is not null then
  execute 'revoke all on public.people_group_invites from authenticated';
end if; end $$;
-- grants for custom tables
do $$
declare g record;
begin
  for g in select * from (values
    ('profiles','select'),('people_blocks','select, insert, update, delete'),
    ('people_threads','select'),('people_thread_members','select'),
    ('people_thread_bots','select'),('people_messages','select, insert, update, delete'),
    ('people_reactions','select, insert, update, delete'),
    ('people_group_join_requests','select'),('bot_group_members','select'),
    ('workspaces','select, update'),('workspace_members','select, insert, update, delete'),
    ('control_commands','select'),('desktop_commands','select')
  ) as v(tbl, privs) loop
    if to_regclass('public.' || g.tbl) is not null then
      execute format('revoke all on public.%I from authenticated', g.tbl);
      execute format('grant %s on public.%I to authenticated', g.privs, g.tbl);
    end if;
  end loop;
end $$;
-- profiles column grants: clients may edit display fields only, never plan/trial/credits.
-- onboarding_completed/primary_bot_id are granted because complete_onboarding is
-- invoker-rights (AGENTS.md); the review-loop guard trigger remains the backstop.
do $$ begin
  if to_regclass('public.profiles') is not null then
    execute 'grant insert (id, display_name, avatar_url, username, language, group_invites, age, user_type, phone_e164, onboarding_completed, primary_bot_id) on public.profiles to authenticated';
    execute 'grant update (display_name, avatar_url, username, language, group_invites, age, user_type, phone_e164, active_workspace_id, onboarding_completed, primary_bot_id, updated_at) on public.profiles to authenticated';
  end if;
exception when undefined_column then raise notice 'profiles column grants partially skipped: column drift, see verify';
end $$;
-- ceyo_api_keys grants are intentionally NOT loosened here; the review-loop
-- hardening file (applied last) restricts them to insert + update(revoked_at,name).

-- ===== 9. storage buckets + object policies ==================================

-- Storage buckets: no insert into storage.buckets exists anywhere in the repo.
-- All created PRIVATE. 'public' is deliberately NOT made public: AGENTS.md says
-- public storage buckets are blocked in this workspace and people-media is private;
-- the edge tool that calls getPublicUrl('public') needs an operator decision
-- (signed URLs) rather than a silent public bucket. See audit.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values
      ('agent-artifacts','agent-artifacts',false),
      ('agent-files','agent-files',false),
      ('agent-workspace','agent-workspace',false),
      ('people-media','people-media',false),
      ('public','public',false)
    on conflict (id) do nothing;
  end if;
exception when others then raise notice 'SKIPPED buckets: %', sqlerrm;
end $$;
-- storage object policies (create-if-absent by policy name)
do $$ begin
  if to_regclass('storage.objects') is not null then
    if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='agent_artifacts_owner_select') then
      execute 'create policy agent_artifacts_owner_select on storage.objects for select to authenticated using (bucket_id = ''agent-artifacts'' and (storage.foldername(name))[1] = auth.uid()::text)';
    end if;
    if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='agent_artifacts_owner_delete') then
      execute 'create policy agent_artifacts_owner_delete on storage.objects for delete to authenticated using (bucket_id = ''agent-artifacts'' and (storage.foldername(name))[1] = auth.uid()::text)';
    end if;
    if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='people_media_member_select') then
      execute 'create policy people_media_member_select on storage.objects for select to authenticated using (bucket_id = ''people-media'' and public.people_media_allowed(name, false))';
    end if;
    if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='people_media_member_insert') then
      execute 'create policy people_media_member_insert on storage.objects for insert to authenticated with check (bucket_id = ''people-media'' and public.people_media_allowed(name, true))';
    end if;
  end if;
exception when others then raise notice 'SKIPPED storage policies: %', sqlerrm;
end $$;
-- agent-files / agent-workspace / public: no client policies (service-role + signed URLs only).

-- ===== 10. realtime publication ==============================================
do $$ begin
  if to_regclass('public.agent_routines') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='agent_routines') then
    execute 'alter publication supabase_realtime add table public.agent_routines';
  end if;
exception when others then raise notice 'SKIPPED realtime agent_routines: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_calls') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='agent_calls') then
    execute 'alter publication supabase_realtime add table public.agent_calls';
  end if;
exception when others then raise notice 'SKIPPED realtime agent_calls: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspaces') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='workspaces') then
    execute 'alter publication supabase_realtime add table public.workspaces';
  end if;
exception when others then raise notice 'SKIPPED realtime workspaces: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.workspace_members') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='workspace_members') then
    execute 'alter publication supabase_realtime add table public.workspace_members';
  end if;
exception when others then raise notice 'SKIPPED realtime workspace_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.control_commands') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='control_commands') then
    execute 'alter publication supabase_realtime add table public.control_commands';
  end if;
exception when others then raise notice 'SKIPPED realtime control_commands: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_jobs') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='agent_jobs') then
    execute 'alter publication supabase_realtime add table public.agent_jobs';
  end if;
exception when others then raise notice 'SKIPPED realtime agent_jobs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.agent_routine_runs') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='agent_routine_runs') then
    execute 'alter publication supabase_realtime add table public.agent_routine_runs';
  end if;
exception when others then raise notice 'SKIPPED realtime agent_routine_runs: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_messages') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='people_messages') then
    execute 'alter publication supabase_realtime add table public.people_messages';
  end if;
exception when others then raise notice 'SKIPPED realtime people_messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.messages') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then
    execute 'alter publication supabase_realtime add table public.messages';
  end if;
exception when others then raise notice 'SKIPPED realtime messages: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_thread_members') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='people_thread_members') then
    execute 'alter publication supabase_realtime add table public.people_thread_members';
  end if;
exception when others then raise notice 'SKIPPED realtime people_thread_members: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_threads') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='people_threads') then
    execute 'alter publication supabase_realtime add table public.people_threads';
  end if;
exception when others then raise notice 'SKIPPED realtime people_threads: %', sqlerrm;
end $$;
do $$ begin
  if to_regclass('public.people_reactions') is not null
     and exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='people_reactions') then
    execute 'alter publication supabase_realtime add table public.people_reactions';
  end if;
exception when others then raise notice 'SKIPPED realtime people_reactions: %', sqlerrm;
end $$;
-- ===== 11. reconstructed RPCs (create-if-absent; live definitions win) =======
do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='add_credits') then
    execute $rpc$
create function public.add_credits(p_user_id uuid, p_amount numeric, p_description text) returns numeric
language plpgsql security definer set search_path = public as $body$
declare v_bal numeric;
begin
  update public.profiles set credits = coalesce(credits,0) + p_amount, updated_at = now()
   where id = p_user_id returning credits into v_bal;
  insert into public.credit_transactions (user_id, amount, action_type, description, balance_after)
  values (p_user_id, p_amount, 'add', p_description, v_bal);
  return v_bal;
end $body$
    $rpc$;
    execute 'revoke all on function public.add_credits(p_user_id uuid, p_amount numeric, p_description text) from public, anon, authenticated; grant execute on function public.add_credits(p_user_id uuid, p_amount numeric, p_description text) to service_role;';
  else
    raise notice 'KEPT live definition of public.add_credits (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc add_credits: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='agent_usage_status') then
    execute $rpc$
create function public.agent_usage_status() returns jsonb
language plpgsql stable security invoker set search_path = public as $body$
declare v_me uuid := auth.uid(); v_plan text; v_limit integer; v_tokens integer;
        v_trial_end timestamptz; v_trial_active boolean; v_trial_used boolean;
        v_remaining numeric; v_step numeric;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  v_plan := public._plan_for_user(v_me);
  v_limit := public.plan_daily_token_limit(v_plan);
  select coalesce(tokens,0) into v_tokens from public.trial_token_usage
   where user_id = v_me and usage_day = (now() at time zone 'utc')::date;
  v_tokens := coalesce(v_tokens, 0);
  select greatest(s.current_period_end, p.trial_ends_at) into v_trial_end
    from public.profiles p
    left join public.subscriptions s on s.user_id = p.id and s.provider = 'trial'
   where p.id = v_me;
  v_trial_active := v_trial_end is not null and v_trial_end > now();
  v_trial_used := v_trial_end is not null
    or exists (select 1 from public.agent_trials where user_id = v_me);
  select allowance_usd - spent_usd into v_remaining from public.agent_usage_balances
   where user_id = v_me and usage_day = (now() at time zone 'utc')::date;
  v_step := 0.01;
  return jsonb_build_object(
    'plan', v_plan, 'isPaid', v_plan <> 'free',
    'hasAccess', v_tokens < v_limit,
    'trialActive', v_trial_active, 'trialEndsAt', v_trial_end,
    'trialUsed', v_trial_used,
    'trialEligible', (not v_trial_used and v_plan = 'free'),
    'trialEnded', (v_trial_used and not v_trial_active and v_plan = 'free'),
    'tokensToday', v_tokens, 'tokenLimit', v_limit,
    'remainingUsd', coalesce(v_remaining, 0), 'stepUsd', v_step);
end $body$
    $rpc$;
    execute 'revoke all on function public.agent_usage_status() from public, anon; grant execute on function public.agent_usage_status() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.agent_usage_status (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc agent_usage_status: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='can_add_to_group') then
    execute $rpc$
create function public.can_add_to_group(p_adder uuid, p_target uuid) returns boolean
language plpgsql stable security definer set search_path = public as $body$
declare v_pref text;
begin
  if p_adder is null or p_target is null or p_adder = p_target then return false; end if;
  if exists (select 1 from public.people_blocks b
             where (b.blocker_id = p_target and b.blocked_id = p_adder)
                or (b.blocker_id = p_adder and b.blocked_id = p_target)) then return false; end if;
  select group_invites into v_pref from public.profiles where id = p_target;
  if v_pref = 'nobody' then return false; end if;
  if v_pref = 'contacts' then
    -- conservative: contacts = an existing shared direct thread
    return exists (select 1 from public.people_threads t
                   join public.people_thread_members a on a.thread_id = t.id and a.user_id = p_adder
                   join public.people_thread_members b on b.thread_id = t.id and b.user_id = p_target
                   where t.kind = 'direct');
  end if;
  return true; -- 'everyone' or unset
end $body$
    $rpc$;
    execute 'revoke all on function public.can_add_to_group(p_adder uuid, p_target uuid) from public, anon; grant execute on function public.can_add_to_group(p_adder uuid, p_target uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.can_add_to_group (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc can_add_to_group: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='can_send_people') then
    execute $rpc$
create function public.can_send_people(_thread uuid) returns boolean
language plpgsql stable security definer set search_path = public as $body$
declare v_kind text;
begin
  if not public.is_people_member(_thread) then return false; end if;
  select kind into v_kind from public.people_threads where id = _thread;
  if v_kind = 'direct' and exists (
    select 1 from public.people_thread_members m
    join public.people_blocks b on b.blocker_id = m.user_id and b.blocked_id = auth.uid()
    where m.thread_id = _thread and m.user_id <> auth.uid()) then return false; end if;
  return true;
end $body$
    $rpc$;
    execute 'revoke all on function public.can_send_people(_thread uuid) from public, anon; grant execute on function public.can_send_people(_thread uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.can_send_people (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc can_send_people: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='cancel_my_card_billing') then
    execute $rpc$
create function public.cancel_my_card_billing() returns boolean
language plpgsql security definer set search_path = public as $body$
begin
  update public.card_billing
     set status = 'cancelled', auto_renew = false, next_charge_at = null, updated_at = now()
   where user_id = auth.uid() and status = 'active';
  return found;
end $body$
    $rpc$;
    execute 'revoke all on function public.cancel_my_card_billing() from public, anon; grant execute on function public.cancel_my_card_billing() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.cancel_my_card_billing (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc cancel_my_card_billing: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='cancel_my_trial') then
    execute $rpc$
create function public.cancel_my_trial(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $body$
declare v_hit boolean;
begin
  update public.subscriptions set status = 'cancelled', updated_at = now()
   where user_id = p_user and provider = 'trial' and status = 'trialing'
     and current_period_end > now();
  v_hit := found;
  if v_hit then
    update public.profiles set plan = 'free', updated_at = now()
     where id = p_user and plan = 'plus';
  end if;
  return v_hit;
end $body$
    $rpc$;
    execute 'revoke all on function public.cancel_my_trial(p_user uuid) from public, anon, authenticated; grant execute on function public.cancel_my_trial(p_user uuid) to service_role;';
  else
    raise notice 'KEPT live definition of public.cancel_my_trial (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc cancel_my_trial: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='charge_agent_usage') then
    execute $rpc$
create function public.charge_agent_usage(p_user_id uuid, p_operation_key text) returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_plan text; v_limit integer; v_tokens integer; v_inserted boolean;
begin
  insert into public.agent_usage_operations (user_id, operation_key, amount_usd)
  values (p_user_id, p_operation_key, 0.01)
  on conflict (user_id, operation_key) do nothing;
  v_inserted := found;
  if not v_inserted then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  v_plan := public._plan_for_user(p_user_id);
  v_limit := public.plan_daily_token_limit(v_plan);
  select coalesce(tokens,0) into v_tokens from public.trial_token_usage
   where user_id = p_user_id and usage_day = (now() at time zone 'utc')::date;
  if coalesce(v_tokens,0) >= v_limit then
    delete from public.agent_usage_operations
     where user_id = p_user_id and operation_key = p_operation_key;
    return jsonb_build_object('ok', false, 'code', 'daily_limit',
                              'tokensToday', coalesce(v_tokens,0), 'tokenLimit', v_limit);
  end if;
  update public.agent_usage_balances set spent_usd = spent_usd + 0.01, updated_at = now()
   where user_id = p_user_id and usage_day = (now() at time zone 'utc')::date;
  return jsonb_build_object('ok', true, 'tokensToday', coalesce(v_tokens,0), 'tokenLimit', v_limit);
end $body$
    $rpc$;
    execute 'revoke all on function public.charge_agent_usage(p_user_id uuid, p_operation_key text) from public, anon, authenticated; grant execute on function public.charge_agent_usage(p_user_id uuid, p_operation_key text) to service_role;';
  else
    raise notice 'KEPT live definition of public.charge_agent_usage (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc charge_agent_usage: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='charge_credits_once') then
    execute $rpc$
create function public.charge_credits_once(p_operation_key text, p_user_id uuid, p_amount numeric, p_action_type text, p_description text) returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_bal numeric; v_tx uuid;
begin
  insert into public.credit_transactions (user_id, amount, action_type, description, operation_key)
  values (p_user_id, -p_amount, p_action_type, p_description, p_operation_key)
  on conflict (operation_key) where operation_key is not null do nothing
  returning id into v_tx;
  if v_tx is null then
    return jsonb_build_object('success', true, 'duplicate', true,
      'credits', coalesce((select credits from public.profiles where id = p_user_id),0));
  end if;
  update public.profiles set credits = credits - p_amount, updated_at = now()
   where id = p_user_id and credits >= p_amount returning credits into v_bal;
  if v_bal is null then
    delete from public.credit_transactions where id = v_tx;
    return jsonb_build_object('success', false, 'code', 'insufficient_credits');
  end if;
  update public.credit_transactions set balance_after = v_bal where id = v_tx;
  return jsonb_build_object('success', true, 'charged', p_amount, 'credits', v_bal);
end $body$
    $rpc$;
    execute 'revoke all on function public.charge_credits_once(p_operation_key text, p_user_id uuid, p_amount numeric, p_action_type text, p_description text) from public, anon, authenticated; grant execute on function public.charge_credits_once(p_operation_key text, p_user_id uuid, p_amount numeric, p_action_type text, p_description text) to service_role;';
  else
    raise notice 'KEPT live definition of public.charge_credits_once (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc charge_credits_once: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='charge_own_credits') then
    execute $rpc$
create function public.charge_own_credits(p_cost numeric, p_action text, p_description text) returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_bal numeric;
begin
  update public.profiles set credits = credits - p_cost, updated_at = now()
   where id = auth.uid() and credits >= p_cost returning credits into v_bal;
  if v_bal is null then
    return jsonb_build_object('success', false, 'charged', 0,
      'credits', coalesce((select credits from public.profiles where id = auth.uid()),0));
  end if;
  insert into public.credit_transactions (user_id, amount, action_type, description, balance_after)
  values (auth.uid(), -p_cost, p_action, p_description, v_bal);
  return jsonb_build_object('success', true, 'charged', p_cost, 'credits', v_bal);
end $body$
    $rpc$;
    execute 'revoke all on function public.charge_own_credits(p_cost numeric, p_action text, p_description text) from public, anon; grant execute on function public.charge_own_credits(p_cost numeric, p_action text, p_description text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.charge_own_credits (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc charge_own_credits: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='claim_agent_browser') then
    execute $rpc$
create function public.claim_agent_browser(p_user uuid, p_bot uuid, p_token text) returns public.agent_browser_contexts
language plpgsql security definer set search_path = public as $body$
declare v_row public.agent_browser_contexts;
begin
  if not exists (select 1 from public.bots b where b.id = p_bot and b.owner_id = p_user) then
    return null;
  end if;
  insert into public.agent_browser_contexts (bot_id, user_id, lease_token, lease_until)
  values (p_bot, p_user, p_token, now() + interval '12 minutes')
  on conflict (bot_id) do nothing;
  update public.agent_browser_contexts
     set lease_token = p_token, lease_until = now() + interval '12 minutes', updated_at = now()
   where bot_id = p_bot and user_id = p_user
     and (lease_until is null or lease_until < now() or lease_token = p_token)
  returning * into v_row;
  return v_row;
end $body$
    $rpc$;
    execute 'revoke all on function public.claim_agent_browser(p_user uuid, p_bot uuid, p_token text) from public, anon, authenticated; grant execute on function public.claim_agent_browser(p_user uuid, p_bot uuid, p_token text) to service_role;';
  else
    raise notice 'KEPT live definition of public.claim_agent_browser (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc claim_agent_browser: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='claim_agent_routines') then
    execute $rpc$
create function public.claim_agent_routines() returns setof public.agent_routines
language sql security definer set search_path = public as $body$
  update public.agent_routines r
     set lease_until = now() + interval '15 minutes', updated_at = now()
   where r.id in (
     select id from public.agent_routines
      where active and next_run_at <= now()
        and (lease_until is null or lease_until < now())
      order by next_run_at limit 20 for update skip locked)
  returning r.*
$body$
    $rpc$;
    execute 'revoke all on function public.claim_agent_routines() from public, anon, authenticated; grant execute on function public.claim_agent_routines() to service_role;';
  else
    raise notice 'KEPT live definition of public.claim_agent_routines (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc claim_agent_routines: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='claim_due_card_charges') then
    execute $rpc$
create function public.claim_due_card_charges() returns setof public.card_billing
language sql security definer set search_path = public as $body$
  update public.card_billing c
     set status = 'charging', updated_at = now()
   where c.user_id in (
     select user_id from public.card_billing
      where status = 'active' and auto_renew and next_charge_at <= now()
      order by next_charge_at limit 50 for update skip locked)
  returning c.*
$body$
    $rpc$;
    execute 'revoke all on function public.claim_due_card_charges() from public, anon, authenticated; grant execute on function public.claim_due_card_charges() to service_role;';
  else
    raise notice 'KEPT live definition of public.claim_due_card_charges (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc claim_due_card_charges: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='claim_team_agent') then
    execute $rpc$
create function public.claim_team_agent()
returns table (agent_id uuid, workspace_id uuid, user_id uuid, goal text, agent_name text, agent_role text, task text, last_result text, cycles integer)
language plpgsql security definer set search_path = public as $body$
begin
  return query
  update public.team_agents a
     set next_run_at = now() + interval '10 minutes', updated_at = now()
    from public.team_workspaces w
   where w.id = a.workspace_id
     and a.id = (select id from public.team_agents
                  where status = 'running' and next_run_at <= now()
                  order by next_run_at limit 1 for update skip locked)
  returning a.id, a.workspace_id, a.user_id, w.goal, a.name, a.role, a.task, a.last_result, a.cycles;
end $body$
    $rpc$;
    execute 'revoke all on function public.claim_team_agent() from public, anon, authenticated; grant execute on function public.claim_team_agent() to service_role;';
  else
    raise notice 'KEPT live definition of public.claim_team_agent (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc claim_team_agent: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='complete_onboarding') then
    execute $rpc$
create function public.complete_onboarding(p_name text, p_avatar text, p_age integer, p_type text, p_bot_name text, p_description text, p_instructions text, p_look jsonb) returns uuid
language plpgsql security invoker set search_path = public as $body$
declare v_me uuid := auth.uid(); v_bot uuid;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  insert into public.profiles (id, display_name, avatar_url, age, user_type)
  values (v_me, p_name, nullif(p_avatar,''), p_age, p_type)
  on conflict (id) do nothing;
  perform 1 from public.profiles where id = v_me for update;
  select primary_bot_id into v_bot from public.profiles where id = v_me;
  if v_bot is null then
    select id into v_bot from public.bots where owner_id = v_me order by created_at limit 1;
  end if;
  if v_bot is null then
    insert into public.bots (owner_id, name, description, instructions, look)
    values (v_me, coalesce(nullif(p_bot_name,''),'Ceyo'), coalesce(p_description,''),
            coalesce(p_instructions,''), coalesce(p_look,'{}'::jsonb))
    returning id into v_bot;
  end if;
  update public.profiles
     set display_name = coalesce(nullif(p_name,''), display_name),
         avatar_url = coalesce(nullif(p_avatar,''), avatar_url),
         age = coalesce(p_age, age), user_type = coalesce(p_type, user_type),
         onboarding_completed = true, primary_bot_id = v_bot, updated_at = now()
   where id = v_me;
  return v_bot;
end $body$
    $rpc$;
    execute 'revoke all on function public.complete_onboarding(p_name text, p_avatar text, p_age integer, p_type text, p_bot_name text, p_description text, p_instructions text, p_look jsonb) from public, anon; grant execute on function public.complete_onboarding(p_name text, p_avatar text, p_age integer, p_type text, p_bot_name text, p_description text, p_instructions text, p_look jsonb) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.complete_onboarding (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc complete_onboarding: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='consume_agentsky_free_video') then
    execute $rpc$
create function public.consume_agentsky_free_video(p_user_id uuid, p_limit integer default 1) returns boolean
language plpgsql security definer set search_path = public as $body$
declare v_count integer;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then return false; end if;
  insert into public.agentsky_free_video_usage (user_id, usage_day, count)
  values (p_user_id, (now() at time zone 'utc')::date, 0)
  on conflict (user_id, usage_day) do nothing;
  update public.agentsky_free_video_usage set count = count + 1, updated_at = now()
   where user_id = p_user_id and usage_day = (now() at time zone 'utc')::date
     and count < greatest(p_limit,0)
  returning count into v_count;
  return v_count is not null;
end $body$
    $rpc$;
    execute 'revoke all on function public.consume_agentsky_free_video(p_user_id uuid, p_limit integer) from public, anon; grant execute on function public.consume_agentsky_free_video(p_user_id uuid, p_limit integer) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.consume_agentsky_free_video (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc consume_agentsky_free_video: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='consume_channel_pairing') then
    execute $rpc$
create function public.consume_channel_pairing(p_platform text, p_external_user text, p_token_hash text) returns uuid
language plpgsql security definer set search_path = public as $body$
declare v_pair public.channel_pairings; v_id uuid;
begin
  delete from public.channel_pairings
   where token_hash = p_token_hash and platform = p_platform and expires_at > now()
  returning * into v_pair;
  if v_pair.id is null then return null; end if;
  insert into public.channel_identities (platform, external_user_id, user_id, bot_id)
  values (p_platform, p_external_user, v_pair.user_id, v_pair.bot_id)
  on conflict (platform, external_user_id) do update
    set user_id = excluded.user_id, bot_id = excluded.bot_id, updated_at = now()
  returning id into v_id;
  return v_id;
end $body$
    $rpc$;
    execute 'revoke all on function public.consume_channel_pairing(p_platform text, p_external_user text, p_token_hash text) from public, anon, authenticated; grant execute on function public.consume_channel_pairing(p_platform text, p_external_user text, p_token_hash text) to service_role;';
  else
    raise notice 'KEPT live definition of public.consume_channel_pairing (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc consume_channel_pairing: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='consume_free_wan_image') then
    execute $rpc$
create function public.consume_free_wan_image(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_count integer; v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('ceyo-wan:' || p_user_id::text, 0));
  select count(*) into v_count from public.image_generations
   where user_id = p_user_id and model = 'wan-free'
     and created_at >= (now() at time zone 'utc')::date;
  if v_count >= 5 then
    return jsonb_build_object('allowed', false, 'remaining', 0);
  end if;
  insert into public.image_generations (user_id, model, status)
  values (p_user_id, 'wan-free', 'pending') returning id into v_id;
  return jsonb_build_object('allowed', true, 'generation_id', v_id, 'remaining', 5 - v_count - 1);
end $body$
    $rpc$;
    execute 'revoke all on function public.consume_free_wan_image(p_user_id uuid) from public, anon, authenticated; grant execute on function public.consume_free_wan_image(p_user_id uuid) to service_role;';
  else
    raise notice 'KEPT live definition of public.consume_free_wan_image (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc consume_free_wan_image: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='create_people_group') then
    execute $rpc$
create function public.create_people_group(p_name text, p_usernames text[], p_bot_ids uuid[]) returns uuid
language plpgsql security definer set search_path = public as $body$
declare v_me uuid := auth.uid(); v_id uuid; v_un text; v_target uuid; v_bot uuid;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  insert into public.people_threads (kind, name, created_by)
  values ('group', coalesce(nullif(p_name,''),'Group'), v_me) returning id into v_id;
  insert into public.people_thread_members (thread_id, user_id, role) values (v_id, v_me, 'owner');
  foreach v_un in array coalesce(p_usernames, '{}'::text[]) loop
    select id into v_target from public.profiles where username = v_un;
    if v_target is not null and v_target <> v_me and public.can_add_to_group(v_me, v_target) then
      insert into public.people_thread_members (thread_id, user_id, role)
      values (v_id, v_target, 'member') on conflict (thread_id, user_id) do nothing;
    end if;
  end loop;
  foreach v_bot in array coalesce(p_bot_ids, '{}'::uuid[]) loop
    if exists (select 1 from public.bots b where b.id = v_bot and b.owner_id = v_me) then
      insert into public.people_thread_bots (thread_id, bot_id, added_by)
      values (v_id, v_bot, v_me) on conflict (thread_id, bot_id) do nothing;
    end if;
  end loop;
  return v_id;
end $body$
    $rpc$;
    execute 'revoke all on function public.create_people_group(p_name text, p_usernames text[], p_bot_ids uuid[]) from public, anon; grant execute on function public.create_people_group(p_name text, p_usernames text[], p_bot_ids uuid[]) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.create_people_group (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc create_people_group: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='deduct_credits') then
    execute $rpc$
create function public.deduct_credits(p_user_id uuid, p_amount numeric, p_action_type text, p_description text) returns numeric
language plpgsql security definer set search_path = public as $body$
declare v_bal numeric;
begin
  update public.profiles set credits = credits - p_amount, updated_at = now()
   where id = p_user_id and credits >= p_amount returning credits into v_bal;
  if v_bal is null then raise exception 'insufficient credits'; end if;
  insert into public.credit_transactions (user_id, amount, action_type, description, balance_after)
  values (p_user_id, -p_amount, p_action_type, p_description, v_bal);
  return v_bal;
end $body$
    $rpc$;
    execute 'revoke all on function public.deduct_credits(p_user_id uuid, p_amount numeric, p_action_type text, p_description text) from public, anon, authenticated; grant execute on function public.deduct_credits(p_user_id uuid, p_amount numeric, p_action_type text, p_description text) to service_role;';
  else
    raise notice 'KEPT live definition of public.deduct_credits (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc deduct_credits: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='delete_people_thread_for_all') then
    execute $rpc$
create function public.delete_people_thread_for_all(p_thread uuid) returns void
language plpgsql security definer set search_path = public as $body$
begin
  if not exists (select 1 from public.people_threads t where t.id = p_thread
                 and (t.created_by = auth.uid()
                      or exists (select 1 from public.people_thread_members m
                                 where m.thread_id = p_thread and m.user_id = auth.uid() and m.role = 'owner'))) then
    raise exception 'only the group owner can delete it for everyone';
  end if;
  delete from public.people_threads where id = p_thread;
end $body$
    $rpc$;
    execute 'revoke all on function public.delete_people_thread_for_all(p_thread uuid) from public, anon; grant execute on function public.delete_people_thread_for_all(p_thread uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.delete_people_thread_for_all (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc delete_people_thread_for_all: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='edit_people_message') then
    execute $rpc$
create function public.edit_people_message(p_message uuid, p_content text, p_delete boolean default false)
returns public.people_messages
language plpgsql security definer set search_path = public as $body$
declare v_row public.people_messages;
begin
  update public.people_messages
     set content = case when p_delete then '' else p_content end,
         deleted_at = case when p_delete then now() else deleted_at end,
         edited_at = now()
   where id = p_message and sender_id = auth.uid() and public.is_people_member(thread_id)
  returning * into v_row;
  if v_row.id is null then raise exception 'message not found or not yours'; end if;
  return v_row;
end $body$
    $rpc$;
    execute 'revoke all on function public.edit_people_message(p_message uuid, p_content text, p_delete boolean) from public, anon; grant execute on function public.edit_people_message(p_message uuid, p_content text, p_delete boolean) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.edit_people_message (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc edit_people_message: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='finish_card_charge') then
    execute $rpc$
create function public.finish_card_charge(p_user uuid, p_ok boolean, p_error text) returns void
language plpgsql security definer set search_path = public as $body$
begin
  if p_ok then
    update public.card_billing
       set status = 'active', failures = 0, last_error = null,
           next_charge_at = now() + case when interval = 'yearly' then interval '1 year' else interval '1 month' end,
           updated_at = now()
     where user_id = p_user and status = 'charging';
  else
    -- fail-closed: a known failure stops auto-renewal instead of retrying a
    -- charge whose outcome might be ambiguous. Operator reviews manually.
    update public.card_billing
       set status = 'failed', failures = failures + 1, last_error = p_error,
           next_charge_at = null, updated_at = now()
     where user_id = p_user and status = 'charging';
  end if;
end $body$
    $rpc$;
    execute 'revoke all on function public.finish_card_charge(p_user uuid, p_ok boolean, p_error text) from public, anon, authenticated; grant execute on function public.finish_card_charge(p_user uuid, p_ok boolean, p_error text) to service_role;';
  else
    raise notice 'KEPT live definition of public.finish_card_charge (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc finish_card_charge: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='finish_routine_run') then
    execute $rpc$
create function public.finish_routine_run(p_run uuid, p_text text, p_metadata jsonb, p_waiting boolean, p_next timestamptz) returns boolean
language plpgsql security definer set search_path = public as $body$
declare v_run public.agent_routine_runs; v_bot uuid; v_conv uuid;
begin
  select * into v_run from public.agent_routine_runs where id = p_run for update;
  if v_run.id is null then return false; end if;
  if v_run.status in ('completed','waiting_user') then return true; end if;
  select conversation_id into v_conv from public.agent_routines where id = v_run.routine_id for update;
  select bot_id into v_bot from public.conversations where id = v_conv;
  if v_conv is not null and coalesce(p_text,'') <> '' then
    insert into public.messages (conversation_id, user_id, bot_id, role, content, metadata)
    values (v_conv, v_run.user_id, v_bot, 'assistant', p_text,
            coalesce(p_metadata,'{}'::jsonb) || jsonb_build_object('routine_run_id', p_run));
  end if;
  update public.agent_routine_runs
     set status = case when p_waiting then 'waiting_user' else 'completed' end,
         result = p_text, updated_at = now()
   where id = p_run;
  update public.agent_routines
     set next_run_at = coalesce(p_next, next_run_at), last_result = p_text,
         last_error = null, lease_until = null, updated_at = now()
   where id = v_run.routine_id;
  return true;
end $body$
    $rpc$;
    execute 'revoke all on function public.finish_routine_run(p_run uuid, p_text text, p_metadata jsonb, p_waiting boolean, p_next timestamptz) from public, anon, authenticated; grant execute on function public.finish_routine_run(p_run uuid, p_text text, p_metadata jsonb, p_waiting boolean, p_next timestamptz) to service_role;';
  else
    raise notice 'KEPT live definition of public.finish_routine_run (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc finish_routine_run: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='get_credit_overview') then
    execute $rpc$
create function public.get_credit_overview() returns jsonb
language sql stable security definer set search_path = public as $body$
  select jsonb_build_object('success', true,
    'credits', coalesce((select credits from public.profiles where id = auth.uid()), 0))
$body$
    $rpc$;
    execute 'revoke all on function public.get_credit_overview() from public, anon; grant execute on function public.get_credit_overview() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.get_credit_overview (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc get_credit_overview: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='get_image_provider_key') then
    execute $rpc$
create function public.get_image_provider_key(p_provider text) returns text
language plpgsql security definer set search_path = public as $body$
declare v_key text;
begin
  -- plaintext column only; if live rows are ciphertext-only this returns null
  -- and the operator must export the live definition (see audit).
  update public.image_provider_keys
     set last_used_at = now(), updated_at = now()
   where id = (select id from public.image_provider_keys
                where provider = p_provider and status = 'active' and api_key is not null
                  and (cooldown_until is null or cooldown_until < now())
                order by failure_count asc, last_used_at asc nulls first
                limit 1 for update skip locked)
  returning api_key into v_key;
  return v_key;
end $body$
    $rpc$;
    execute 'revoke all on function public.get_image_provider_key(p_provider text) from public, anon, authenticated; grant execute on function public.get_image_provider_key(p_provider text) to service_role;';
  else
    raise notice 'KEPT live definition of public.get_image_provider_key (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc get_image_provider_key: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='grant_user_credits') then
    execute $rpc$
create function public.grant_user_credits(p_user_id uuid, p_amount numeric, p_action_type text, p_description text) returns numeric
language plpgsql security definer set search_path = public as $body$
declare v_bal numeric;
begin
  update public.profiles set credits = coalesce(credits,0) + p_amount, updated_at = now()
   where id = p_user_id returning credits into v_bal;
  insert into public.credit_transactions (user_id, amount, action_type, description, balance_after)
  values (p_user_id, p_amount, p_action_type, p_description, v_bal);
  return v_bal;
end $body$
    $rpc$;
    execute 'revoke all on function public.grant_user_credits(p_user_id uuid, p_amount numeric, p_action_type text, p_description text) from public, anon, authenticated; grant execute on function public.grant_user_credits(p_user_id uuid, p_amount numeric, p_action_type text, p_description text) to service_role;';
  else
    raise notice 'KEPT live definition of public.grant_user_credits (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc grant_user_credits: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='has_paid_plan') then
    execute $rpc$
create function public.has_paid_plan(p_user_id uuid) returns boolean
language sql stable security definer set search_path = public as $body$
  select public._plan_for_user(p_user_id) <> 'free'
$body$
    $rpc$;
    execute 'revoke all on function public.has_paid_plan(p_user_id uuid) from public, anon, authenticated; grant execute on function public.has_paid_plan(p_user_id uuid) to service_role;';
  else
    raise notice 'KEPT live definition of public.has_paid_plan (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc has_paid_plan: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='has_role') then
    execute $rpc$
create function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $body$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$body$
    $rpc$;
    execute 'revoke all on function public.has_role(_user_id uuid, _role public.app_role) from public, anon; grant execute on function public.has_role(_user_id uuid, _role public.app_role) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.has_role (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc has_role: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='is_people_member') then
    execute $rpc$
create function public.is_people_member(_thread uuid) returns boolean
language sql stable security definer set search_path = public as $body$
  select exists (select 1 from public.people_thread_members m
                 where m.thread_id = _thread and m.user_id = auth.uid())
$body$
    $rpc$;
    execute 'revoke all on function public.is_people_member(_thread uuid) from public, anon; grant execute on function public.is_people_member(_thread uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.is_people_member (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc is_people_member: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='join_people_invite') then
    execute $rpc$
create function public.join_people_invite(p_token text) returns text
language plpgsql security definer set search_path = public as $body$
declare v_thread uuid; v_approval boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select thread_id into v_thread from public.people_group_invites where token = p_token;
  if v_thread is null then raise exception 'invalid invite'; end if;
  if public.is_people_member(v_thread) then return v_thread::text; end if;
  select coalesce(join_requires_approval,false) into v_approval from public.people_threads where id = v_thread;
  if v_approval then
    insert into public.people_group_join_requests (thread_id, user_id, status)
    values (v_thread, auth.uid(), 'pending')
    on conflict (thread_id, user_id) do update set status = 'pending', updated_at = now();
    return 'pending';
  end if;
  insert into public.people_thread_members (thread_id, user_id, role)
  values (v_thread, auth.uid(), 'member') on conflict (thread_id, user_id) do nothing;
  return v_thread::text;
end $body$
    $rpc$;
    execute 'revoke all on function public.join_people_invite(p_token text) from public, anon; grant execute on function public.join_people_invite(p_token text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.join_people_invite (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc join_people_invite: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='leave_people_thread') then
    execute $rpc$
create function public.leave_people_thread(p_thread uuid) returns void
language plpgsql security definer set search_path = public as $body$
begin
  -- owner must transfer/delete first (conservative; live semantics unverified)
  if exists (select 1 from public.people_thread_members
             where thread_id = p_thread and user_id = auth.uid() and role = 'owner') then
    raise exception 'owner cannot leave; transfer ownership or delete the group';
  end if;
  delete from public.people_thread_members where thread_id = p_thread and user_id = auth.uid();
end $body$
    $rpc$;
    execute 'revoke all on function public.leave_people_thread(p_thread uuid) from public, anon; grant execute on function public.leave_people_thread(p_thread uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.leave_people_thread (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc leave_people_thread: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='mark_people_read') then
    execute $rpc$
create function public.mark_people_read(p_thread uuid, p_until timestamptz) returns void
language sql security definer set search_path = public as $body$
  update public.people_thread_members
     set last_read_at = greatest(coalesce(last_read_at,'epoch'::timestamptz), p_until)
   where thread_id = p_thread and user_id = auth.uid()
$body$
    $rpc$;
    execute 'revoke all on function public.mark_people_read(p_thread uuid, p_until timestamptz) from public, anon; grant execute on function public.mark_people_read(p_thread uuid, p_until timestamptz) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.mark_people_read (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc mark_people_read: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='my_card_billing') then
    execute $rpc$
create function public.my_card_billing() returns jsonb
language sql stable security definer set search_path = public as $body$
  select case when c.user_id is null then null else jsonb_build_object(
    'tier', c.tier, 'interval', c.interval, 'status', c.status,
    'nextChargeAt', c.next_charge_at,
    'cardLast4', right(regexp_replace(coalesce(c.card_masked,''), '[^0-9]', '', 'g'), 4)) end
  from (select 1) x
  left join public.card_billing c on c.user_id = auth.uid()
$body$
    $rpc$;
    execute 'revoke all on function public.my_card_billing() from public, anon; grant execute on function public.my_card_billing() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.my_card_billing (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc my_card_billing: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='my_people_threads') then
    execute $rpc$
create function public.my_people_threads() returns jsonb
language plpgsql stable security definer set search_path = public as $body$
declare v_me uuid := auth.uid(); v_out jsonb;
begin
  if v_me is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(x order by x->>'updatedAt' desc), '[]'::jsonb) into v_out from (
    select jsonb_build_object(
      'id', t.id, 'kind', t.kind, 'name', t.name,
      'updatedAt', t.updated_at, 'lastReadAt', me.last_read_at,
      'unreadCount', (select count(*) from public.people_messages pm
                      where pm.thread_id = t.id and pm.sender_id is distinct from v_me
                        and pm.deleted_at is null
                        and pm.created_at > greatest(coalesce(me.last_read_at,'epoch'::timestamptz), me.joined_at)),
      'members', coalesce((select jsonb_agg(jsonb_build_object(
                        'id', m.user_id, 'username', pr.username,
                        'displayName', pr.display_name, 'avatarUrl', pr.avatar_url,
                        'role', m.role))
                      from public.people_thread_members m
                      left join public.profiles pr on pr.id = m.user_id
                      where m.thread_id = t.id), '[]'::jsonb),
      'last', (select jsonb_build_object('content', pm.content, 'senderId', pm.sender_id,
                        'botId', pm.bot_id, 'createdAt', pm.created_at)
               from public.people_messages pm where pm.thread_id = t.id
               order by pm.created_at desc limit 1)
    ) as x
    from public.people_threads t
    join public.people_thread_members me on me.thread_id = t.id and me.user_id = v_me
  ) s;
  return v_out;
end $body$
    $rpc$;
    execute 'revoke all on function public.my_people_threads() from public, anon; grant execute on function public.my_people_threads() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.my_people_threads (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc my_people_threads: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='my_trial_tokens_today') then
    execute $rpc$
create function public.my_trial_tokens_today() returns integer
language sql stable security definer set search_path = public as $body$
  select coalesce((select tokens from public.trial_token_usage
                   where user_id = auth.uid()
                     and usage_day = (now() at time zone 'utc')::date), 0)
$body$
    $rpc$;
    execute 'revoke all on function public.my_trial_tokens_today() from public, anon; grant execute on function public.my_trial_tokens_today() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.my_trial_tokens_today (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc my_trial_tokens_today: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='next_provider_key') then
    execute $rpc$
create function public.next_provider_key(p_provider text) returns public.provider_api_keys
language plpgsql security definer set search_path = public as $body$
declare v_row public.provider_api_keys;
begin
  update public.provider_api_keys
     set last_used_at = now(), updated_at = now()
   where id = (select id from public.provider_api_keys
                where provider = p_provider and status = 'active'
                  and coalesce(is_active, true)
                  and (cooldown_until is null or cooldown_until < now())
                order by failure_count asc, last_used_at asc nulls first
                limit 1 for update skip locked)
  returning * into v_row;
  return v_row;
end $body$
    $rpc$;
    execute 'revoke all on function public.next_provider_key(p_provider text) from public, anon, authenticated; grant execute on function public.next_provider_key(p_provider text) to service_role;';
  else
    raise notice 'KEPT live definition of public.next_provider_key (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc next_provider_key: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='open_bot_thread') then
    execute $rpc$
create function public.open_bot_thread(p_bot uuid) returns public.conversations
language plpgsql security definer set search_path = public as $body$
declare v_me uuid := auth.uid(); v_row public.conversations;
begin
  if not exists (select 1 from public.bots b where b.id = p_bot and b.owner_id = v_me) then
    raise exception 'bot not found';
  end if;
  select * into v_row from public.conversations
   where user_id = v_me and bot_id = p_bot order by updated_at desc limit 1;
  if v_row.id is null then
    insert into public.conversations (user_id, bot_id) values (v_me, p_bot) returning * into v_row;
  end if;
  return v_row;
end $body$
    $rpc$;
    execute 'revoke all on function public.open_bot_thread(p_bot uuid) from public, anon; grant execute on function public.open_bot_thread(p_bot uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.open_bot_thread (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc open_bot_thread: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='open_direct_thread') then
    execute $rpc$
create function public.open_direct_thread(p_username text) returns uuid
language plpgsql security definer set search_path = public as $body$
declare v_me uuid := auth.uid(); v_other uuid; v_key text; v_id uuid;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  select id into v_other from public.profiles where username = p_username;
  if v_other is null then raise exception 'user not found'; end if;
  if v_other = v_me then raise exception 'cannot open a direct thread with yourself'; end if;
  if exists (select 1 from public.people_blocks b
             where (b.blocker_id = v_other and b.blocked_id = v_me)
                or (b.blocker_id = v_me and b.blocked_id = v_other)) then
    raise exception 'blocked';
  end if;
  v_key := least(v_me::text, v_other::text) || ':' || greatest(v_me::text, v_other::text);
  select id into v_id from public.people_threads where direct_key = v_key;
  if v_id is null then
    insert into public.people_threads (kind, name, created_by, direct_key)
    values ('direct', '', v_me, v_key)
    on conflict (direct_key) where direct_key is not null do nothing
    returning id into v_id;
    if v_id is null then select id into v_id from public.people_threads where direct_key = v_key; end if;
  end if;
  insert into public.people_thread_members (thread_id, user_id, role)
  values (v_id, v_me, 'member'), (v_id, v_other, 'member')
  on conflict (thread_id, user_id) do nothing;
  return v_id;
end $body$
    $rpc$;
    execute 'revoke all on function public.open_direct_thread(p_username text) from public, anon; grant execute on function public.open_direct_thread(p_username text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.open_direct_thread (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc open_direct_thread: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='people_group_invite') then
    execute $rpc$
create function public.people_group_invite(p_thread uuid, p_reset boolean default false) returns text
language plpgsql security definer set search_path = public as $body$
declare v_token text;
begin
  if not public.is_people_group_manager(p_thread) then raise exception 'not a group manager'; end if;
  select token into v_token from public.people_group_invites where thread_id = p_thread;
  if v_token is null or p_reset then
    v_token := encode(gen_random_bytes(18), 'hex');
    insert into public.people_group_invites (thread_id, token, created_by)
    values (p_thread, v_token, auth.uid())
    on conflict (thread_id) do update set token = excluded.token, created_by = excluded.created_by;
  end if;
  return v_token;
end $body$
    $rpc$;
    execute 'revoke all on function public.people_group_invite(p_thread uuid, p_reset boolean) from public, anon; grant execute on function public.people_group_invite(p_thread uuid, p_reset boolean) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.people_group_invite (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc people_group_invite: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='people_media_allowed') then
    execute $rpc$
create function public.people_media_allowed(_name text, _send boolean) returns boolean
language plpgsql stable security definer set search_path = public as $body$
declare v_thread uuid;
begin
  begin v_thread := split_part(_name, '/', 1)::uuid;
  exception when others then return false; end;
  if _send then return public.can_send_people(v_thread); end if;
  return public.is_people_member(v_thread);
end $body$
    $rpc$;
    execute 'revoke all on function public.people_media_allowed(_name text, _send boolean) from public, anon; grant execute on function public.people_media_allowed(_name text, _send boolean) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.people_media_allowed (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc people_media_allowed: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='people_read_state') then
    execute $rpc$
create function public.people_read_state(p_thread uuid)
returns table (user_id uuid, last_read_at timestamptz)
language sql stable security definer set search_path = public as $body$
  select m.user_id, m.last_read_at from public.people_thread_members m
  where m.thread_id = p_thread and public.is_people_member(p_thread)
$body$
    $rpc$;
    execute 'revoke all on function public.people_read_state(p_thread uuid) from public, anon; grant execute on function public.people_read_state(p_thread uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.people_read_state (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc people_read_state: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='people_unread_counts') then
    execute $rpc$
create function public.people_unread_counts()
returns table (thread_id uuid, unread_count bigint)
language sql stable security definer set search_path = public as $body$
  select me.thread_id, count(pm.id)
  from public.people_thread_members me
  left join public.people_messages pm
    on pm.thread_id = me.thread_id and pm.sender_id is distinct from auth.uid()
   and pm.deleted_at is null
   and pm.created_at > greatest(coalesce(me.last_read_at,'epoch'::timestamptz), me.joined_at)
  where me.user_id = auth.uid()
  group by me.thread_id
$body$
    $rpc$;
    execute 'revoke all on function public.people_unread_counts() from public, anon; grant execute on function public.people_unread_counts() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.people_unread_counts (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc people_unread_counts: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='preview_people_invite') then
    execute $rpc$
create function public.preview_people_invite(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $body$
declare v_thread uuid; v_out jsonb;
begin
  select thread_id into v_thread from public.people_group_invites where token = p_token;
  if v_thread is null then return null; end if;
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'description', t.description, 'avatarUrl', t.avatar_url,
    'memberCount', (select count(*) from public.people_thread_members m where m.thread_id = t.id),
    'requiresApproval', coalesce(t.join_requires_approval, false),
    'isMember', public.is_people_member(t.id),
    'requestStatus', (select r.status from public.people_group_join_requests r
                      where r.thread_id = t.id and r.user_id = auth.uid()))
  into v_out from public.people_threads t where t.id = v_thread;
  return v_out;
end $body$
    $rpc$;
    execute 'revoke all on function public.preview_people_invite(p_token text) from public, anon; grant execute on function public.preview_people_invite(p_token text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.preview_people_invite (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc preview_people_invite: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='record_trial_tokens') then
    execute $rpc$
create function public.record_trial_tokens(p_user uuid, p_tokens integer) returns void
language sql security definer set search_path = public as $body$
  insert into public.trial_token_usage (user_id, usage_day, tokens, updated_at)
  values (p_user, (now() at time zone 'utc')::date, greatest(p_tokens,0), now())
  on conflict (user_id, usage_day) do update
    set tokens = public.trial_token_usage.tokens + excluded.tokens, updated_at = now()
$body$
    $rpc$;
    execute 'revoke all on function public.record_trial_tokens(p_user uuid, p_tokens integer) from public, anon, authenticated; grant execute on function public.record_trial_tokens(p_user uuid, p_tokens integer) to service_role;';
  else
    raise notice 'KEPT live definition of public.record_trial_tokens (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc record_trial_tokens: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='redeem_gift_card') then
    execute $rpc$
create function public.redeem_gift_card(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $body$
begin
  if to_regprocedure('billing_private.redeem_gift_card(text)') is null then
    raise exception 'gift card redemption is not configured';
  end if;
  return billing_private.redeem_gift_card(p_code);
end $body$
    $rpc$;
    execute 'revoke all on function public.redeem_gift_card(p_code text) from public, anon; grant execute on function public.redeem_gift_card(p_code text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.redeem_gift_card (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc redeem_gift_card: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='refund_credits_once') then
    execute $rpc$
create function public.refund_credits_once(p_operation_key text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_tx public.credit_transactions; v_bal numeric;
begin
  update public.credit_transactions set refunded_at = now()
   where operation_key = p_operation_key and refunded_at is null and amount < 0
  returning * into v_tx;
  if v_tx.id is null then return jsonb_build_object('success', false, 'code', 'not_found_or_refunded'); end if;
  update public.profiles set credits = coalesce(credits,0) - v_tx.amount, updated_at = now()
   where id = v_tx.user_id returning credits into v_bal;
  insert into public.credit_transactions (user_id, amount, action_type, description, balance_after)
  values (v_tx.user_id, -v_tx.amount, 'refund', p_reason, v_bal);
  return jsonb_build_object('success', true, 'refunded', -v_tx.amount, 'credits', v_bal);
end $body$
    $rpc$;
    execute 'revoke all on function public.refund_credits_once(p_operation_key text, p_reason text) from public, anon, authenticated; grant execute on function public.refund_credits_once(p_operation_key text, p_reason text) to service_role;';
  else
    raise notice 'KEPT live definition of public.refund_credits_once (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc refund_credits_once: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='reserve_agentphone_call') then
    execute $rpc$
create function public.reserve_agentphone_call(p_user uuid, p_bot uuid, p_conversation uuid, p_call uuid, p_to text, p_goal text) returns text
language plpgsql security definer set search_path = public as $body$
declare v_today integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('ceyo-phone:' || p_user::text, 0));
  if exists (select 1 from public.phone_calls where id = p_call) then return 'existing'; end if;
  if not exists (select 1 from public.bots b where b.id = p_bot and b.owner_id = p_user) then
    return 'limit';
  end if;
  if exists (select 1 from public.phone_calls
             where user_id = p_user and status in ('queued','ringing','in_progress','unknown')) then
    return 'busy';
  end if;
  select count(*) into v_today from public.phone_calls
   where user_id = p_user and created_at >= (now() at time zone 'utc')::date;
  if v_today >= 10 then return 'limit'; end if;
  insert into public.phone_calls (id, user_id, bot_id, conversation_id, counterpart, purpose, status, direction)
  values (p_call, p_user, p_bot, p_conversation, p_to, p_goal, 'queued', 'outbound');
  return 'reserved';
end $body$
    $rpc$;
    execute 'revoke all on function public.reserve_agentphone_call(p_user uuid, p_bot uuid, p_conversation uuid, p_call uuid, p_to text, p_goal text) from public, anon, authenticated; grant execute on function public.reserve_agentphone_call(p_user uuid, p_bot uuid, p_conversation uuid, p_call uuid, p_to text, p_goal text) to service_role;';
  else
    raise notice 'KEPT live definition of public.reserve_agentphone_call (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc reserve_agentphone_call: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='reserve_free_video_call_minute') then
    execute $rpc$
create function public.reserve_free_video_call_minute() returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_me uuid := auth.uid(); v_paid boolean; v_day date;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  v_paid := public._plan_for_user(v_me) <> 'free';
  if v_paid then return jsonb_build_object('allowed', true, 'isPaid', true); end if;
  v_day := (now() at time zone 'Africa/Cairo')::date;
  insert into public.free_video_call_daily_usage (user_id, call_day)
  values (v_me, v_day) on conflict (user_id, call_day) do nothing;
  return jsonb_build_object('allowed', found, 'isPaid', false);
end $body$
    $rpc$;
    execute 'revoke all on function public.reserve_free_video_call_minute() from public, anon; grant execute on function public.reserve_free_video_call_minute() to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.reserve_free_video_call_minute (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc reserve_free_video_call_minute: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='save_bot_group') then
    execute $rpc$
create function public.save_bot_group(p_name text, p_coordinator uuid, p_members uuid[], p_category text, p_id uuid) returns uuid
language plpgsql security definer set search_path = public as $body$
declare v_me uuid := auth.uid(); v_id uuid; v_bot uuid; v_pos integer := 0;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_members is null or not (p_coordinator = any(p_members)) then
    raise exception 'coordinator must be a member';
  end if;
  foreach v_bot in array p_members loop
    if not exists (select 1 from public.bots b where b.id = v_bot and b.owner_id = v_me) then
      raise exception 'bot not owned';
    end if;
  end loop;
  if p_id is not null then
    update public.bot_groups set name = p_name, coordinator_id = p_coordinator,
           category = coalesce(p_category, category), updated_at = now()
     where id = p_id and owner_id = v_me returning id into v_id;
    if v_id is null then raise exception 'group not found'; end if;
    delete from public.bot_group_members where group_id = v_id;
  else
    insert into public.bot_groups (owner_id, name, coordinator_id, category)
    values (v_me, p_name, p_coordinator, coalesce(p_category,'general')) returning id into v_id;
  end if;
  foreach v_bot in array p_members loop
    insert into public.bot_group_members (group_id, bot_id, position)
    values (v_id, v_bot, v_pos) on conflict (group_id, bot_id) do update set position = excluded.position;
    v_pos := v_pos + 1;
  end loop;
  return v_id;
end $body$
    $rpc$;
    execute 'revoke all on function public.save_bot_group(p_name text, p_coordinator uuid, p_members uuid[], p_category text, p_id uuid) from public, anon; grant execute on function public.save_bot_group(p_name text, p_coordinator uuid, p_members uuid[], p_category text, p_id uuid) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.save_bot_group (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc save_bot_group: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='search_people') then
    execute $rpc$
create function public.search_people(p_query text)
returns table (id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = public as $body$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where p.id <> auth.uid() and p.username is not null
    and (p.username ilike '%' || p_query || '%' or p.display_name ilike '%' || p_query || '%')
  order by p.username limit 20
$body$
    $rpc$;
    execute 'revoke all on function public.search_people(p_query text) from public, anon; grant execute on function public.search_people(p_query text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.search_people (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc search_people: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='start_pro_trial') then
    execute $rpc$
create function public.start_pro_trial(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_end timestamptz; v_plan text;
begin
  perform pg_advisory_xact_lock(hashtextextended('ceyo-trial:' || p_user::text, 0));
  select current_period_end into v_end from public.subscriptions
   where user_id = p_user and provider = 'trial' and status = 'trialing'
     and current_period_end > now();
  if v_end is not null then
    return jsonb_build_object('trial_ends_at', v_end, 'already_active', true);
  end if;
  if exists (select 1 from public.agent_trials where user_id = p_user)
     or exists (select 1 from public.subscriptions where user_id = p_user and provider = 'trial')
     or exists (select 1 from public.profiles where id = p_user and trial_ends_at is not null) then
    raise exception 'trial already used';
  end if;
  v_plan := public._plan_for_user(p_user);
  v_end := now() + interval '7 days';
  insert into public.agent_trials (user_id, started_at, ends_at) values (p_user, now(), v_end)
  on conflict (user_id) do nothing;
  if v_plan in ('pro','ultra','premium') then
    -- never downgrade a higher paid plan; trial is recorded as consumed only
    return jsonb_build_object('trial_ends_at', v_end, 'kept_plan', v_plan);
  end if;
  insert into public.subscriptions (user_id, plan, interval, provider, status, current_period_end)
  values (p_user, 'plus', 'monthly', 'trial', 'trialing', v_end)
  on conflict (user_id) do update
    set plan = 'plus', provider = 'trial', status = 'trialing',
        current_period_end = excluded.current_period_end, updated_at = now();
  update public.profiles set plan = 'plus', trial_ends_at = v_end, updated_at = now() where id = p_user;
  return jsonb_build_object('trial_ends_at', v_end);
end $body$
    $rpc$;
    execute 'revoke all on function public.start_pro_trial(p_user uuid) from public, anon, authenticated; grant execute on function public.start_pro_trial(p_user uuid) to service_role;';
  else
    raise notice 'KEPT live definition of public.start_pro_trial (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc start_pro_trial: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='take_agentsky_key') then
    execute $rpc$
create function public.take_agentsky_key() returns jsonb
language plpgsql security definer set search_path = public as $body$
declare v_row public.agentsky_keys;
begin
  update public.agentsky_keys set last_used_at = now(), updated_at = now()
   where id = (select id from public.agentsky_keys where active
                order by last_used_at asc nulls first limit 1 for update skip locked)
  returning * into v_row;
  if v_row.id is null then return null; end if;
  return jsonb_build_object('id', v_row.id, 'key_value', v_row.key_value);
end $body$
    $rpc$;
    execute 'revoke all on function public.take_agentsky_key() from public, anon, authenticated; grant execute on function public.take_agentsky_key() to service_role;';
  else
    raise notice 'KEPT live definition of public.take_agentsky_key (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc take_agentsky_key: %', sqlerrm;
end $$;

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='update_people_group') then
    execute $rpc$
create function public.update_people_group(p_thread uuid, p_name text, p_description text, p_avatar text) returns void
language plpgsql security definer set search_path = public as $body$
begin
  if not public.is_people_group_manager(p_thread) then raise exception 'not a group manager'; end if;
  update public.people_threads
     set name = coalesce(p_name, name), description = coalesce(p_description, description),
         avatar_url = coalesce(p_avatar, avatar_url), updated_at = now()
   where id = p_thread;
end $body$
    $rpc$;
    execute 'revoke all on function public.update_people_group(p_thread uuid, p_name text, p_description text, p_avatar text) from public, anon; grant execute on function public.update_people_group(p_thread uuid, p_name text, p_description text, p_avatar text) to authenticated, service_role;';
  else
    raise notice 'KEPT live definition of public.update_people_group (create-if-absent)';
  end if;
exception when others then raise notice 'SKIPPED rpc update_people_group: %', sqlerrm;
end $$;
-- ===== 12. vault credential RPCs (allowlisted, service-role only) ============

do $$ begin
  if to_regclass('vault.decrypted_secrets') is null or to_regclass('vault.secrets') is null then
    raise notice 'SKIPPED vault credential RPCs: vault schema absent';
    return;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='read_runtime_credential') then
    execute $rpc$
      create function public.read_runtime_credential(p_name text) returns text
      language plpgsql security definer set search_path = public, vault as $body$
      begin
        if p_name not in ('CEYO_TELEGRAM_CHANNEL_TOKEN','CEYO_XCHAT_TOKEN','CEYO_XCHAT_USER_ID',
                          'CEYO_XCHAT_CONSUMER_SECRET','AGENTSKY_API_KEY',
                          'KASHIER_MERCHANT_ID','KASHIER_PAYMENT_API_KEY','KASHIER_API_KEY') then
          raise exception 'credential not allowlisted';
        end if;
        return (select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1);
      end $body$
    $rpc$;
    execute 'revoke all on function public.read_runtime_credential(text) from public, anon, authenticated';
    execute 'grant execute on function public.read_runtime_credential(text) to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='store_runtime_credential') then
    execute $rpc$
      create function public.store_runtime_credential(p_name text, p_value text) returns void
      language plpgsql security definer set search_path = public, vault as $body$
      declare v_id uuid;
      begin
        if p_name not in ('CEYO_TELEGRAM_CHANNEL_TOKEN','CEYO_XCHAT_TOKEN','CEYO_XCHAT_USER_ID',
                          'CEYO_XCHAT_CONSUMER_SECRET','AGENTSKY_API_KEY',
                          'KASHIER_MERCHANT_ID','KASHIER_PAYMENT_API_KEY','KASHIER_API_KEY') then
          raise exception 'credential not allowlisted';
        end if;
        select id into v_id from vault.secrets where name = p_name;
        if v_id is null then
          perform vault.create_secret(p_value, p_name);
        else
          perform vault.update_secret(v_id, p_value, p_name);
        end if;
      end $body$
    $rpc$;
    execute 'revoke all on function public.store_runtime_credential(text, text) from public, anon, authenticated';
    execute 'grant execute on function public.store_runtime_credential(text, text) to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='read_channel_credential') then
    execute $rpc$
      create function public.read_channel_credential(p_name text) returns text
      language sql security definer set search_path = public as $body$
        select case when p_name in ('CEYO_TELEGRAM_CHANNEL_TOKEN','CEYO_XCHAT_TOKEN',
                                    'CEYO_XCHAT_USER_ID','CEYO_XCHAT_CONSUMER_SECRET')
                    then public.read_runtime_credential(p_name) end
      $body$
    $rpc$;
    execute 'revoke all on function public.read_channel_credential(text) from public, anon, authenticated';
    execute 'grant execute on function public.read_channel_credential(text) to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='store_channel_credential') then
    execute $rpc$
      create function public.store_channel_credential(p_name text, p_value text) returns void
      language plpgsql security definer set search_path = public as $body$
      begin
        if p_name not in ('CEYO_TELEGRAM_CHANNEL_TOKEN','CEYO_XCHAT_TOKEN',
                          'CEYO_XCHAT_USER_ID','CEYO_XCHAT_CONSUMER_SECRET') then
          raise exception 'credential not allowlisted';
        end if;
        perform public.store_runtime_credential(p_name, p_value);
      end $body$
    $rpc$;
    execute 'revoke all on function public.store_channel_credential(text, text) from public, anon, authenticated';
    execute 'grant execute on function public.store_channel_credential(text, text) to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='read_telegram_bot_token') then
    execute $rpc$
      create function public.read_telegram_bot_token() returns text
      language sql security definer set search_path = public as $body$
        select public.read_runtime_credential('CEYO_TELEGRAM_CHANNEL_TOKEN')
      $body$
    $rpc$;
    execute 'revoke all on function public.read_telegram_bot_token() from public, anon, authenticated';
    execute 'grant execute on function public.read_telegram_bot_token() to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='store_telegram_bot_token') then
    execute $rpc$
      create function public.store_telegram_bot_token(p_token text) returns void
      language sql security definer set search_path = public as $body$
        select public.store_runtime_credential('CEYO_TELEGRAM_CHANNEL_TOKEN', p_token)
      $body$
    $rpc$;
    execute 'revoke all on function public.store_telegram_bot_token(text) from public, anon, authenticated';
    execute 'grant execute on function public.store_telegram_bot_token(text) to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='read_agentsky_api_key') then
    execute $rpc$
      create function public.read_agentsky_api_key() returns text
      language sql security definer set search_path = public as $body$
        select public.read_runtime_credential('AGENTSKY_API_KEY')
      $body$
    $rpc$;
    execute 'revoke all on function public.read_agentsky_api_key() from public, anon, authenticated';
    execute 'grant execute on function public.read_agentsky_api_key() to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='store_agentsky_api_key') then
    execute $rpc$
      create function public.store_agentsky_api_key(p_key text) returns void
      language sql security definer set search_path = public as $body$
        select public.store_runtime_credential('AGENTSKY_API_KEY', p_key)
      $body$
    $rpc$;
    execute 'revoke all on function public.store_agentsky_api_key(text) from public, anon, authenticated';
    execute 'grant execute on function public.store_agentsky_api_key(text) to service_role';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
                 where n.nspname='public' and p.proname='read_kashier_credentials') then
    execute $rpc$
      create function public.read_kashier_credentials() returns jsonb
      language sql security definer set search_path = public as $body$
        select jsonb_build_object(
          'KASHIER_MERCHANT_ID', public.read_runtime_credential('KASHIER_MERCHANT_ID'),
          'KASHIER_PAYMENT_API_KEY', coalesce(public.read_runtime_credential('KASHIER_PAYMENT_API_KEY'),
                                              public.read_runtime_credential('KASHIER_API_KEY')))
      $body$
    $rpc$;
    execute 'revoke all on function public.read_kashier_credentials() from public, anon, authenticated';
    execute 'grant execute on function public.read_kashier_credentials() to service_role';
  end if;
exception when others then raise notice 'SKIPPED vault credential RPCs: %', sqlerrm;
end $$;

commit;
-- VERIFY (read-only): run 20261222-schema-completeness-verify.sql next.
