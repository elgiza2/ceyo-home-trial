-- Ceyo Part C audit Dec 24 2026 — PREPARE ONLY, NOT APPLIED. Idempotent.
-- Storage: repo has NO bucket/policy DDL in migrations; the only definition
-- is the unapplied schema-completeness §9. Code uses agent-artifacts
-- (client download/remove, path <user_id>/<id>/file), people-media (client
-- upload path <thread_id>/<uuid>, signed URLs), agent-files/agent-workspace
-- (service-role + signed URLs), and a bucket literally named "public" with
-- getPublicUrl (supabase/functions/_shared/agentkernel/tools.ts:140-143).
-- This file makes all five private and adds owner/member object policies.
-- WARNING: setting "public" private breaks getPublicUrl links for agent-run
-- artifacts until that edge tool switches to signed URLs — operator decision,
-- do not apply silently. Existing wider storage policies OR with these;
-- review 00-verify §5 and drop true-permissive ones deliberately.
begin;
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id,name,public) values
      ('agent-artifacts','agent-artifacts',false),
      ('agent-files','agent-files',false),
      ('agent-workspace','agent-workspace',false),
      ('people-media','people-media',false),
      ('public','public',false)
    on conflict (id) do update set public = false;
  end if;
exception when others then raise notice 'SKIPPED buckets: %', sqlerrm;
end $$;

do $$ begin
  if to_regclass('storage.objects') is not null then
    if not exists (select 1 from pg_policies where schemaname='storage'
                   and tablename='objects' and policyname='agent_artifacts_owner_select_audit') then
      execute 'create policy agent_artifacts_owner_select_audit on storage.objects
               for select to authenticated using (bucket_id = ''agent-artifacts''
               and (storage.foldername(name))[1] = auth.uid()::text)';
    end if;
    if not exists (select 1 from pg_policies where schemaname='storage'
                   and tablename='objects' and policyname='agent_artifacts_owner_delete_audit') then
      execute 'create policy agent_artifacts_owner_delete_audit on storage.objects
               for delete to authenticated using (bucket_id = ''agent-artifacts''
               and (storage.foldername(name))[1] = auth.uid()::text)';
    end if;
    -- people-media: first path segment is the thread id; member-only.
    if not exists (select 1 from pg_policies where schemaname='storage'
                   and tablename='objects' and policyname='people_media_member_select_audit') then
      execute $p$create policy people_media_member_select_audit on storage.objects
        for select to authenticated using (bucket_id = 'people-media' and exists (
          select 1 from public.people_thread_members m
          where m.thread_id::text = (storage.foldername(name))[1]
            and m.user_id = auth.uid()))$p$;
    end if;
    if not exists (select 1 from pg_policies where schemaname='storage'
                   and tablename='objects' and policyname='people_media_member_insert_audit') then
      execute $p$create policy people_media_member_insert_audit on storage.objects
        for insert to authenticated with check (bucket_id = 'people-media' and exists (
          select 1 from public.people_thread_members m
          where m.thread_id::text = (storage.foldername(name))[1]
            and m.user_id = auth.uid()))$p$;
    end if;
  end if;
exception when others then raise notice 'SKIPPED storage policies: %', sqlerrm;
end $$;
-- agent-files / agent-workspace / public: intentionally NO client policies
-- (service-role + signed URLs only).
commit;
