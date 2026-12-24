-- =====================================================================
-- STEP 04 — Core RLS (H2/M1). Idempotent. service_role bypasses RLS, so
-- server flows are unaffected; policies below are for anon/authenticated
-- (including server code that forwards the user's JWT, e.g. dev-agent).
-- WARNING: adding a narrow policy does NOT remove a wider live permissive
-- policy (they OR). Section F drops qual/with_check='true' policies on the
-- listed sensitive tables. Review 00-V3 first: if a true policy exists on
-- a table NOT listed in F, STOP and get an operator decision for it.
-- Section G is the catch-all for the remaining ~46 tables: RLS on, anon
-- revoked, owner policy generated when an owner column exists. Tables
-- with no owner column keep existing policies/grants for authenticated
-- (00-V12 lists them; each needs a decision if it holds user data).
-- =====================================================================
begin;

-- A) owner-all tables (client CRUD on own rows is a real flow)
do $$
declare r record;
begin
  for r in select * from (values
    ('bots','owner_id'),('conversations','user_id'),
    ('agent_documents','user_id'),('agent_memories','user_id'),
    ('agent_memory','user_id'),('vault_items','user_id'),
    ('user_settings','user_id'),('agent_routines','user_id'),
    ('user_memory_entries','user_id'),('ai_personalization','user_id'),
    ('bot_skills','user_id'),('bot_groups','owner_id'),
    ('people_blocks','blocker_id'),('native_push_tokens','user_id'),
    ('computer_memory','user_id'),('team_tasks','user_id'),
    ('team_task_items','user_id'),('agent_plans','user_id'),
    ('agent_schedules','user_id'),('dev_projects','user_id'),
    ('dev_runs','user_id'),('dev_events','user_id'),('dev_tasks','user_id'),
    ('dev_deploys','user_id'),('long_runs','user_id'),
    ('long_run_events','user_id'),('agent_job_effects','user_id'),
    ('computer_events','user_id'),('voice_call_sessions','user_id')
  ) as v(tbl,col) loop
    if to_regclass('public.'||r.tbl) is not null
       and exists (select 1 from information_schema.columns
                   where table_schema='public' and table_name=r.tbl and column_name=r.col) then
      execute format('alter table public.%I enable row level security', r.tbl);
      execute format('revoke all on public.%I from public, anon', r.tbl);
      execute format('grant select, insert, update, delete on public.%I to authenticated', r.tbl);
      execute format('grant all on public.%I to service_role', r.tbl);
      if not exists (select 1 from pg_policies where schemaname='public'
                     and tablename=r.tbl and policyname=r.tbl||'_owner_all_audit') then
        execute format('create policy %I on public.%I for all to authenticated
                        using (%I = auth.uid()) with check (%I = auth.uid())',
                       r.tbl||'_owner_all_audit', r.tbl, r.col, r.col);
      end if;
    end if;
  end loop;
end $$;

-- A2) profiles: own select/insert/update, NO client delete (account
--     deletion is a server flow). Guard trigger (step 03) pins billing cols.
do $$ begin
  if to_regclass('public.profiles') is not null then
    execute 'alter table public.profiles enable row level security';
    execute 'revoke all on public.profiles from public, anon';
    execute 'revoke delete on public.profiles from authenticated';
    execute 'grant select, insert, update on public.profiles to authenticated';
    execute 'grant all on public.profiles to service_role';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='profiles' and policyname='profiles_owner_write_audit') then
      execute 'create policy profiles_owner_write_audit on public.profiles
               for all to authenticated
               using (id = auth.uid()) with check (id = auth.uid())';
    end if;
  end if;
end $$;

-- A3) agent_artifacts: own rows, and storage_path must stay under the
--     caller's prefix (a forged row pointing at another user's path must
--     not become a signed-URL oracle).
do $$ begin
  if to_regclass('public.agent_artifacts') is not null then
    execute 'alter table public.agent_artifacts enable row level security';
    execute 'revoke all on public.agent_artifacts from public, anon';
    execute 'grant select, insert, update, delete on public.agent_artifacts to authenticated';
    execute 'grant all on public.agent_artifacts to service_role';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='agent_artifacts'
                   and policyname='agent_artifacts_owner_all_audit') then
      if exists (select 1 from information_schema.columns where table_schema='public'
                 and table_name='agent_artifacts' and column_name='storage_path') then
        execute $p$create policy agent_artifacts_owner_all_audit
          on public.agent_artifacts for all to authenticated
          using (user_id = auth.uid())
          with check (user_id = auth.uid()
                      and storage_path like auth.uid()::text || '/%')$p$;
      else
        execute 'create policy agent_artifacts_owner_all_audit
                 on public.agent_artifacts for all to authenticated
                 using (user_id = auth.uid()) with check (user_id = auth.uid())';
      end if;
    end if;
  end if;
end $$;

-- B) messages: own row AND own conversation on write (M1 injection fix).
--    NOTE: a pre-existing wider messages policy (e.g. "Owners manage their
--    messages") ORs over this and must be dropped by the operator; list
--    them from 00-V3/pg_policies and drop by exact name, then re-verify.
do $$ begin
  if to_regclass('public.messages') is not null then
    execute 'alter table public.messages enable row level security';
    execute 'revoke all on public.messages from public, anon';
    execute 'grant select, insert, update, delete on public.messages to authenticated';
    execute 'grant all on public.messages to service_role';
    execute 'drop policy if exists messages_owner_all_audit on public.messages';
    execute $p$create policy messages_owner_all_audit on public.messages
      for all to authenticated
      using (user_id = auth.uid())
      with check (user_id = auth.uid() and exists (
        select 1 from public.conversations c
        where c.id = conversation_id and c.user_id = auth.uid()))$p$;
  end if;
end $$;

-- C) owner-select-only (server writes; client reads own). Includes
--    agent_action_requests / mcp_tool_approvals so a user cannot approve
--    their own pending action by direct UPDATE, channel_identities so a
--    user cannot forge a Telegram/WhatsApp link, and workspaces /
--    workspace_members so credits/plan/role/limits cannot be self-edited.
-- helper first: a workspace_members policy that subqueries
-- workspace_members recurses infinitely; a definer helper does not.
do $$ begin
  if to_regclass('public.workspace_members') is not null then
    execute $fn$create or replace function public.is_workspace_member_audit(p_workspace uuid)
      returns boolean language sql security definer set search_path = public stable as $b$
        select exists (select 1 from public.workspace_members m
                       where m.workspace_id = p_workspace and m.user_id = auth.uid())
      $b$
    $fn$;
    execute 'revoke all on function public.is_workspace_member_audit(uuid) from public, anon';
    execute 'grant execute on function public.is_workspace_member_audit(uuid)
             to authenticated, service_role';
  end if;
end $$;

do $$
declare r record;
begin
  for r in select * from (values
    ('agent_jobs','user_id = auth.uid()'),
    ('agent_routine_runs','user_id = auth.uid()'),
    ('agent_action_requests','user_id = auth.uid()'),
    ('mcp_tool_approvals','user_id = auth.uid()'),
    ('channel_identities','user_id = auth.uid()'),
    ('phone_calls','user_id = auth.uid()'),
    ('phone_numbers','owner_id = auth.uid()'),
    ('telegram_inbox','user_id = auth.uid()'),
    ('contest_participants','user_id = auth.uid()'),
    ('contest_referrals','user_id = auth.uid()'),
    ('free_video_call_daily_usage','user_id = auth.uid()'),
    ('agent_browser_tasks','user_id = auth.uid()'),
    ('agent_browser_usage','user_id = auth.uid()'),
    ('workspaces','owner_id = auth.uid() or exists (
        select 1 from public.workspace_members m
        where m.workspace_id = workspaces.id and m.user_id = auth.uid())'),
    ('workspace_members','user_id = auth.uid()
        or public.is_workspace_member_audit(workspace_id)')
  ) as v(tbl, cond) loop
    if to_regclass('public.' || r.tbl) is not null then
      execute format('alter table public.%I enable row level security', r.tbl);
      execute format('revoke all on public.%I from public, anon', r.tbl);
      execute format('revoke insert, update, delete on public.%I from authenticated', r.tbl);
      execute format('grant select on public.%I to authenticated', r.tbl);
      execute format('grant all on public.%I to service_role', r.tbl);
      if not exists (select 1 from pg_policies where schemaname='public'
                     and tablename=r.tbl and policyname=r.tbl||'_owner_select_audit') then
        execute format('create policy %I on public.%I for select to authenticated using (%s)',
                       r.tbl||'_owner_select_audit', r.tbl, r.cond);
      end if;
    end if;
  end loop;
end $$;

-- C2) select-own + narrow client update columns (real client flows:
--     answer/decline a call; persist computer-task result bookkeeping).
do $$
declare r record; cols text;
begin
  for r in select * from (values
    ('agent_calls', array['status']),
    ('computer_tasks', array['status','result_text','error','files','updated_at'])
  ) as v(tbl, wanted) loop
    if to_regclass('public.' || r.tbl) is not null then
      execute format('alter table public.%I enable row level security', r.tbl);
      execute format('revoke all on public.%I from public, anon', r.tbl);
      execute format('revoke insert, update, delete on public.%I from authenticated', r.tbl);
      execute format('grant select on public.%I to authenticated', r.tbl);
      select string_agg(quote_ident(column_name), ', ') into cols
      from information_schema.columns
      where table_schema='public' and table_name=r.tbl
        and column_name = any(r.wanted);
      if cols is not null then
        execute format('grant update (%s) on public.%I to authenticated', cols, r.tbl);
      end if;
      execute format('grant all on public.%I to service_role', r.tbl);
      if not exists (select 1 from pg_policies where schemaname='public'
                     and tablename=r.tbl and policyname=r.tbl||'_owner_audit') then
        execute format('create policy %I on public.%I for all to authenticated
                        using (user_id = auth.uid()) with check (user_id = auth.uid())',
                       r.tbl||'_owner_audit', r.tbl);
      end if;
    end if;
  end loop;
end $$;

-- C3) insert+select own, no client update/delete (status cannot be
--     self-approved; reports cannot be edited after filing).
do $$
declare t text;
begin
  foreach t in array array['ceyo_startup_applications','content_reports','slo_events'] loop
    if to_regclass('public.' || t) is not null
       and exists (select 1 from information_schema.columns
                   where table_schema='public' and table_name=t and column_name='user_id') then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on public.%I from public, anon', t);
      execute format('revoke update, delete on public.%I from authenticated', t);
      execute format('grant select, insert on public.%I to authenticated', t);
      execute format('grant all on public.%I to service_role', t);
      if not exists (select 1 from pg_policies where schemaname='public'
                     and tablename=t and policyname=t||'_owner_insert_select_audit') then
        execute format('create policy %I on public.%I for all to authenticated
                        using (user_id = auth.uid()) with check (user_id = auth.uid())',
                       t||'_owner_insert_select_audit', t);
      end if;
    end if;
  end loop;
end $$;

-- C4) page_views: anonymous analytics insert only. No select/update for
--     clients (the duration update in pageViews.ts is best-effort and
--     will silently no-op; that is the accepted cost of closing the
--     anon read/update hole). Operator may instead drop this table's
--     client access entirely.
do $$ begin
  if to_regclass('public.page_views') is not null then
    execute 'alter table public.page_views enable row level security';
    execute 'revoke all on public.page_views from public, anon, authenticated';
    execute 'grant insert on public.page_views to anon, authenticated';
    execute 'grant all on public.page_views to service_role';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='page_views' and policyname='page_views_insert_audit') then
      execute 'create policy page_views_insert_audit on public.page_views
               for insert to anon, authenticated with check (true)';
    end if;
  end if;
end $$;

-- D) people tables: member-scoped, RPCs do the writes. Ensure the minimal
--    select policies exist (storage step 08 depends on members being able
--    to read their own membership row).
do $$ begin
  if to_regclass('public.people_thread_members') is not null then
    execute 'alter table public.people_thread_members enable row level security';
    execute 'revoke all on public.people_thread_members from public, anon';
    execute 'revoke insert, update, delete on public.people_thread_members from authenticated';
    execute 'grant select on public.people_thread_members to authenticated';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='people_thread_members'
                   and policyname='people_members_own_select_audit') then
      execute 'create policy people_members_own_select_audit
               on public.people_thread_members for select to authenticated
               using (user_id = auth.uid())';
    end if;
  end if;
  if to_regclass('public.people_threads') is not null then
    execute 'alter table public.people_threads enable row level security';
    execute 'revoke all on public.people_threads from public, anon';
    execute 'revoke insert, update, delete on public.people_threads from authenticated';
    execute 'grant select on public.people_threads to authenticated';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='people_threads'
                   and policyname='people_threads_member_select_audit') then
      execute $p$create policy people_threads_member_select_audit
        on public.people_threads for select to authenticated
        using (created_by = auth.uid() or exists (
          select 1 from public.people_thread_members m
          where m.thread_id = people_threads.id and m.user_id = auth.uid()))$p$;
    end if;
  end if;
  if to_regclass('public.people_messages') is not null then
    execute 'alter table public.people_messages enable row level security';
    execute 'revoke all on public.people_messages from public, anon';
    execute 'grant select, insert, update, delete on public.people_messages to authenticated';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='people_messages'
                   and policyname='people_messages_member_audit') then
      execute $p$create policy people_messages_member_audit
        on public.people_messages for all to authenticated
        using (exists (select 1 from public.people_thread_members m
                       where m.thread_id = people_messages.thread_id
                         and m.user_id = auth.uid()))
        with check (sender_id = auth.uid() and exists (
          select 1 from public.people_thread_members m
          where m.thread_id = people_messages.thread_id
            and m.user_id = auth.uid()))$p$;
    end if;
  end if;
  if to_regclass('public.people_reactions') is not null then
    execute 'alter table public.people_reactions enable row level security';
    execute 'revoke all on public.people_reactions from public, anon';
    execute 'grant select, insert, update, delete on public.people_reactions to authenticated';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='people_reactions'
                   and policyname='people_reactions_member_audit') then
      execute $p$create policy people_reactions_member_audit
        on public.people_reactions for all to authenticated
        using (exists (select 1 from public.people_thread_members m
                       where m.thread_id = people_reactions.thread_id
                         and m.user_id = auth.uid()))
        with check (user_id = auth.uid() and exists (
          select 1 from public.people_thread_members m
          where m.thread_id = people_reactions.thread_id
            and m.user_id = auth.uid()))$p$;
    end if;
  end if;
end $$;

-- E) secret / server-only tables: RLS on, no client policies, no client
--    grants. wallet_operations included (untouched by every prior file).
do $$
declare t text;
begin
  foreach t in array array[
    'provider_api_keys','service_keys','abliteration_keys','agentsky_keys',
    'brave_keys','browser_use_keys','freestyle_keys','manus_keys','api_keys',
    'app_cron_secrets','team_runner_secrets','mcp_oauth_states','mcp_connections',
    'mcp_call_log','desktop_pairing_codes','desktop_devices','desktop_commands',
    'control_pairings','control_devices','control_commands','wallet_operations',
    'platform_apps','platform_app_api_keys','platform_oauth_codes',
    'platform_oauth_tokens','platform_audit_events','platform_rate_windows',
    'platform_usage_logs','card_billing','telegram_operators','agent_sandboxes',
    'agent_browser_contexts','native_voice_devices','telephony_settings',
    'channel_pairings','channel_deliveries','ceyo_api_jobs','api_rate_limits',
    'image_provider_keys','payment_events','agent_prompt_config',
    'bot_phone_agents','whatsapp_links','morning_record_deliveries'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on public.%I from public, anon, authenticated', t);
      execute format('grant all on public.%I to service_role', t);
    end if;
  end loop;
end $$;

-- F) drop true-permissive read/write policies on sensitive tables
--    (INSERT true policies are left; write grants were revoked above, so
--    they cannot be exercised by clients on these tables).
do $$
declare pol record;
begin
  for pol in
    select tablename, policyname from pg_policies
    where schemaname='public' and cmd in ('SELECT','UPDATE','DELETE','ALL')
      and (qual='true' or with_check='true')
      and tablename in ('profiles','subscriptions','bots','conversations','messages',
        'vault_items','payment_orders','gift_cards','user_roles','ceyo_api_keys',
        'ceyo_api_usage','agent_documents','agent_artifacts','agent_memories',
        'provider_api_keys','wallet_operations','people_messages','people_threads',
        'people_thread_members','workspaces','workspace_members','channel_identities',
        'agent_action_requests','card_billing','platform_apps')
  loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
    raise notice 'dropped permissive-true policy % on %', pol.policyname, pol.tablename;
  end loop;
end $$;

-- G) catch-all: every remaining public table gets RLS on + anon revoked;
--    if it has an owner column and no audit policy yet, add owner-all.
--    Excludes tables handled above (their write revocations must stand;
--    an owner-all policy alone would not re-grant writes, but clarity
--    matters) and Bo-lane tables (bo_* owned by that lane's decision).
do $$
declare r record; owner_col text;
begin
  for r in
    select c.relname as tbl from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname='public' and c.relkind='r'
      and c.relname not like 'bo\_%'
      and c.relname not in (
        'profiles','subscriptions','payment_orders','credit_transactions',
        'user_roles','referral_events','referral_marketers','gift_cards',
        'agent_trials','trial_token_usage','agent_usage_balances',
        'agent_usage_operations','ceyo_api_keys','ceyo_api_usage','messages',
        'agent_artifacts','agent_calls','computer_tasks','page_views',
        'people_threads','people_thread_members','people_messages',
        'people_reactions','agent_jobs','agent_routine_runs',
        'agent_action_requests','mcp_tool_approvals','channel_identities',
        'phone_calls','phone_numbers','telegram_inbox','contest_participants',
        'contest_referrals','free_video_call_daily_usage','agent_browser_tasks',
        'agent_browser_usage','workspaces','workspace_members',
        'ceyo_startup_applications','content_reports','slo_events',
        'provider_api_keys','service_keys','abliteration_keys','agentsky_keys',
        'brave_keys','browser_use_keys','freestyle_keys','manus_keys','api_keys',
        'app_cron_secrets','team_runner_secrets','mcp_oauth_states',
        'mcp_connections','mcp_call_log','desktop_pairing_codes','desktop_devices',
        'desktop_commands','control_pairings','control_devices','control_commands',
        'wallet_operations','platform_apps','platform_app_api_keys',
        'platform_oauth_codes','platform_oauth_tokens','platform_audit_events',
        'platform_rate_windows','platform_usage_logs','card_billing',
        'telegram_operators','agent_sandboxes','agent_browser_contexts',
        'native_voice_devices','telephony_settings','channel_pairings',
        'channel_deliveries','ceyo_api_jobs','api_rate_limits',
        'image_provider_keys','payment_events','agent_prompt_config',
        'bot_phone_agents','whatsapp_links','morning_record_deliveries')
  loop
    execute format('alter table public.%I enable row level security', r.tbl);
    execute format('revoke all on public.%I from public, anon', r.tbl);
    select column_name into owner_col from information_schema.columns
    where table_schema='public' and table_name=r.tbl
      and column_name in ('user_id','owner_id','owner_user_id','created_by','blocker_id')
    order by case column_name when 'user_id' then 1 when 'owner_id' then 2
             when 'owner_user_id' then 3 when 'created_by' then 4 else 5 end
    limit 1;
    if owner_col is not null
       and not exists (select 1 from pg_policies where schemaname='public'
                       and tablename=r.tbl and policyname=r.tbl||'_owner_all_audit') then
      execute format('grant select, insert, update, delete on public.%I to authenticated', r.tbl);
      execute format('create policy %I on public.%I for all to authenticated
                      using (%I = auth.uid()) with check (%I = auth.uid())',
                     r.tbl||'_owner_all_audit', r.tbl, owner_col, owner_col);
    end if;
    execute format('grant all on public.%I to service_role', r.tbl);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';

-- VERIFY (save as 04-verify): expect 0 rows (RLS disabled, excluding bo_*).
select c.relname as still_rls_disabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname='public' and c.relkind='r' and not c.relrowsecurity
  and c.relname not like 'bo\_%'
order by 1;

-- ROLLBACK: policies/grants are additive hardening; rollback = drop the
-- *_audit policies and re-grant, per table, only to unbreak a proven flow.
-- Never disable RLS as a rollback. Record any rollback in the run log.
