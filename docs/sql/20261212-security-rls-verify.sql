-- Security audit 2026-12-12: verify + lock down RLS. Run manually in Supabase SQL editor.
-- 1) READ-ONLY report: tables WITHOUT row security (must be empty after step 2).
select tablename from pg_tables where schemaname='public' and rowsecurity=false order by 1;
-- 2) READ-ONLY report: permissive policies (review each; secrets tables must have none).
select tablename, policyname, roles, cmd, qual from pg_policies where schemaname='public' order by 1,2;
-- 3) Deny-all RLS on secret/key tables (service role bypasses RLS; anon/authenticated get nothing).
do $$
declare t text;
begin
  foreach t in array array['service_keys','abliteration_keys','agentsky_keys','brave_keys','browser_use_keys',
    'freestyle_keys','manus_keys','api_keys','app_cron_secrets','team_runner_secrets','provider_api_keys',
    'mcp_oauth_states','desktop_pairing_codes'] loop
    if exists (select 1 from pg_tables where schemaname='public' and tablename=t) then
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;
-- 4) Storage buckets must be private except intentionally public assets.
select id, name, public from storage.buckets order by 1;
