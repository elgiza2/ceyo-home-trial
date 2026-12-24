-- Ceyo Part C audit Dec 24 2026 — PREPARE ONLY, NOT APPLIED. Idempotent.
-- Core-table RLS: enable + owner policies where repo has none outside the
-- unapplied schema-completeness file; service-only deny for secret tables;
-- messages must belong to a conversation the caller owns (today's policy
-- checks user_id only, so A can inject rows into B's conversation_id and
-- service-role history reads by conversation_id will include them).
-- WARNING: adding a narrow policy does NOT remove a wider live permissive
-- policy (they OR). Review 00-verify output §2 first; §C below drops
-- qual/with_check='true' SELECT/UPDATE/DELETE/ALL policies on the listed
-- sensitive tables only. INSERT policies are left alone.
begin;

-- A) owner-scoped tables (user_id / owner_id / id = auth.uid())
do $$
declare r record;
begin
  for r in select * from (values
    ('profiles','id'),('bots','owner_id'),('conversations','user_id'),
    ('agent_documents','user_id'),('agent_artifacts','user_id'),
    ('agent_memories','user_id'),('agent_memory','user_id'),
    ('vault_items','user_id'),('user_settings','user_id'),
    ('agent_routines','user_id'),('user_memory_entries','user_id'),
    ('ai_personalization','user_id')
  ) as v(tbl,col) loop
    if to_regclass('public.'||r.tbl) is not null
       and exists (select 1 from information_schema.columns
                   where table_schema='public' and table_name=r.tbl and column_name=r.col) then
      execute format('alter table public.%I enable row level security', r.tbl);
      execute format('revoke all on public.%I from anon', r.tbl);
      if not exists (select 1 from pg_policies where schemaname='public'
                     and tablename=r.tbl and policyname=r.tbl||'_owner_all_audit') then
        execute format('create policy %I on public.%I for all to authenticated
                        using (%I = auth.uid()) with check (%I = auth.uid())',
                       r.tbl||'_owner_all_audit', r.tbl, r.col, r.col);
      end if;
    end if;
  end loop;
end $$;

-- B) messages: own row AND own conversation (insert/update), own row read/delete
do $$ begin
  if to_regclass('public.messages') is not null then
    execute 'alter table public.messages enable row level security';
    execute 'revoke all on public.messages from anon';
    execute 'drop policy if exists messages_owner_all_audit on public.messages';
    execute $p$create policy messages_owner_all_audit on public.messages
      for all to authenticated
      using (user_id = auth.uid())
      with check (user_id = auth.uid() and exists (
        select 1 from public.conversations c
        where c.id = conversation_id and c.user_id = auth.uid()))$p$;
  end if;
end $$;
-- NOTE: pre-existing wider messages policies (e.g. "Owners manage their
-- messages" from 20261207120000) must be dropped by the operator for B to
-- bite; they are not dropped here blindly because client flows may depend
-- on the exact name. List them via 00-verify §2 / pg_policies.

-- C) secret/service-only tables: RLS on, no client policies, no client grants.
-- wallet_operations included: only server code touches it
-- (src/lib/wallet/operations.server.ts); it was left untouched by every
-- prior SQL file.
do $$
declare t text;
begin
  foreach t in array array[
    'provider_api_keys','service_keys','abliteration_keys','agentsky_keys',
    'brave_keys','browser_use_keys','freestyle_keys','manus_keys','api_keys',
    'app_cron_secrets','team_runner_secrets','mcp_oauth_states',
    'desktop_pairing_codes','control_pairings','wallet_operations',
    'platform_app_api_keys','platform_oauth_codes','platform_oauth_tokens',
    'card_billing','telegram_operators','agent_sandboxes','ceyo_api_jobs',
    'api_rate_limits','image_provider_keys'
  ] loop
    if to_regclass('public.'||t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on public.%I from anon, authenticated, public', t);
      execute format('grant all on public.%I to service_role', t);
    end if;
  end loop;
end $$;

-- D) drop true-permissive read/write policies on sensitive tables
do $$
declare pol record;
begin
  for pol in
    select tablename, policyname from pg_policies
    where schemaname='public' and cmd in ('SELECT','UPDATE','DELETE','ALL')
      and (qual='true' or with_check='true')
      and tablename in ('profiles','subscriptions','bots','conversations','messages',
        'vault_items','payment_orders','gift_cards','user_roles','ceyo_api_keys',
        'agent_documents','agent_artifacts','agent_memories','provider_api_keys',
        'wallet_operations','people_messages','people_threads','people_thread_members')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
    raise notice 'dropped permissive-true policy % on %', pol.policyname, pol.tablename;
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
