-- =====================================================================
-- STEP 08 — Storage (H3). OPERATOR DECISION STEP. Idempotent.
-- PART A (runs as pasted): agent-artifacts / agent-files /
-- agent-workspace / people-media private + owner/member object policies.
-- PART B (commented out at the bottom): flipping the bucket literally
-- named "public" to private. That BREAKS getPublicUrl links for agent-run
-- artifacts (supabase/functions/_shared/agentkernel/tools.ts) until that
-- edge tool switches to signed URLs. Hamza/operator must choose:
--   B1 flip now and accept broken old artifact links, or
--   B2 ship signed URLs first, then flip, or
--   B3 keep public and accept world-readable agent-run artifacts
--      (NO-GO for heavy marketing until B1/B2).
-- Fixes vs old sql-ordered 10: failures are no longer swallowed by an
-- exception handler (old file could commit having applied nothing);
-- true-permissive storage policies STOP the step instead of silently
-- OR-ing over the new narrow policies; public-bucket flip separated.
-- STOP before this step if 00-V8 shows a true-qual storage policy you
-- cannot identify, or a public bucket holding user files that is not
-- listed here.
-- =====================================================================
begin;

do $$
declare pol record;
begin
  for pol in
    select policyname, cmd, qual, with_check from pg_policies
    where schemaname='storage' and tablename='objects'
      and (qual='true' or with_check='true')
  loop
    raise exception 'STOP step 08: true-permissive storage policy % (cmd %) exists; identify its bucket/purpose and drop or narrow it deliberately, then re-run', pol.policyname, pol.cmd;
  end loop;
end $$;

insert into storage.buckets (id, name, public) values
  ('agent-artifacts','agent-artifacts',false),
  ('agent-files','agent-files',false),
  ('agent-workspace','agent-workspace',false),
  ('people-media','people-media',false)
on conflict (id) do update set public = false;

do $$ begin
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
  if not exists (select 1 from pg_policies where schemaname='storage'
                 and tablename='objects' and policyname='people_media_member_delete_audit') then
    execute $p$create policy people_media_member_delete_audit on storage.objects
      for delete to authenticated using (bucket_id = 'people-media' and exists (
        select 1 from public.people_thread_members m
        where m.thread_id::text = (storage.foldername(name))[1]
          and m.user_id = auth.uid()))$p$;
  end if;
end $$;
-- agent-files / agent-workspace: intentionally NO client policies
-- (service-role + signed URLs only). Signed-URL lifetimes (7d/30d in
-- code) remain a Medium residual; shorten in code, not SQL.
commit;

-- VERIFY (save as 08-verify): Part A buckets must show public=false.
-- The "public" bucket row shows the Part B decision state.
select id, public from storage.buckets
where id in ('agent-artifacts','agent-files','agent-workspace','people-media','public')
order by 1;

-- ================= PART B — OPERATOR DECISION, DO NOT AUTO-APPLY ======
-- Uncomment ONLY after choosing B1/B2 above, then run as its own paste:
-- begin;
-- insert into storage.buckets (id, name, public) values ('public','public',false)
-- on conflict (id) do update set public = false;
-- commit;
-- Then re-run the VERIFY select: all five rows public=false.
-- ROLLBACK Part A/B: update storage.buckets set public=true where id='...';
-- (reopens world-readable files; record the decision and date).
