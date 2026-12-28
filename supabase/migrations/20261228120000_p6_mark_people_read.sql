-- P6 Dec 28 2026: mark_people_read still 403 (42501 people_thread_members)
-- after P1. Likely cause: operator applied a 1-arg overload
-- mark_people_read(uuid) while the client calls (uuid, timestamptz), or the
-- function owner lacks table privileges so SECURITY DEFINER still denies.
-- OPERATOR: apply this whole file once in Supabase SQL editor.
-- It drops every overload, recreates scoped SECURITY DEFINER functions,
-- transfers ownership to postgres (table owner) when permitted, and grants
-- execute only to authenticated. No broad table grant to anon/authenticated.

do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('mark_people_read','people_read_state')
  loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;
end $$;

create function public.mark_people_read(p_thread uuid, p_until timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_thread is null then return; end if;
  update public.people_thread_members
     set last_read_at = greatest(coalesce(last_read_at, '-infinity'::timestamptz), coalesce(p_until, now()))
   where thread_id = p_thread and user_id = auth.uid();
end $$;

create function public.people_read_state(p_thread uuid)
returns table (user_id uuid, last_read_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, m.last_read_at
  from public.people_thread_members m
  where m.thread_id = p_thread
    and exists (select 1 from public.people_thread_members me
                where me.thread_id = p_thread and me.user_id = auth.uid());
$$;

-- Definer must be able to touch the table: owner = postgres.
do $$ begin
  begin alter function public.mark_people_read(uuid, timestamptz) owner to postgres; exception when others then null; end;
  begin alter function public.people_read_state(uuid) owner to postgres; exception when others then null; end;
  begin grant select, update on public.people_thread_members to postgres; exception when others then null; end;
end $$;

revoke all on function public.mark_people_read(uuid, timestamptz) from public, anon;
revoke all on function public.people_read_state(uuid) from public, anon;
grant execute on function public.mark_people_read(uuid, timestamptz) to authenticated;
grant execute on function public.people_read_state(uuid) to authenticated;

-- VERIFY (run signed-in): select public.mark_people_read('<thread-uuid>', now());
-- expect success, no 42501. Check owner/definer:
-- select proname, prosecdef, pg_get_userbyid(proowner) from pg_proc
--  where proname in ('mark_people_read','people_read_state');
