-- P2 Dec 28 2026: realtime subscriptions agent_jobs/agent_routine_runs/messages
-- (+agent_routines) failed live; Activity/notifications went stale.
-- PREPARE ONLY in patch — operator applies after checking pg_publication_tables
-- / pg_policies / relrowsecurity live. Idempotent/guarded.
do $$
declare t text;
begin
  foreach t in array array['agent_jobs','agent_routine_runs','messages','agent_routines'] loop
    if to_regclass('public.'||t) is not null
       and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
    if to_regclass('public.'||t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('grant select on public.%I to authenticated', t);
      if not exists (select 1 from pg_policies where schemaname='public' and tablename=t and policyname=t||'_owner_select_p2') then
        execute format('create policy %I on public.%I for select to authenticated using (user_id = auth.uid())', t||'_owner_select_p2', t);
      end if;
    end if;
  end loop;
end $$;
-- NOTE: if a table lacks user_id or an existing stricter policy conflicts,
-- stop and reconcile manually — do not weaken existing policies.
