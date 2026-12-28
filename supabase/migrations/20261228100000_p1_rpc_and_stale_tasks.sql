-- P1 Dec 28 2026: RPC permission-denied fixes + stale task cleanup.
-- OPERATOR: apply once in Supabase SQL editor / migration runner.
-- No broad table grants: both RPCs are SECURITY DEFINER and scoped to
-- auth.uid() only. card_billing / people_thread_members stay revoked
-- from anon/authenticated direct access.

-- 1) my_card_billing: current user only, safe fields only (never token).
create or replace function public.my_card_billing()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when auth.uid() is null then null else (
    select jsonb_build_object(
      'tier', cb.tier,
      'interval', cb.interval,
      'status', cb.status,
      'nextChargeAt', cb.next_charge_at,
      'cardLast4', nullif(right(regexp_replace(coalesce(cb.card_masked, ''), '\D', '', 'g'), 4), '')
    )
    from public.card_billing cb
    where cb.user_id = auth.uid()
    order by cb.updated_at desc
    limit 1
  ) end;
$$;

create or replace function public.cancel_my_card_billing()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if auth.uid() is null then return false; end if;
  update public.card_billing
     set status = 'cancelled', next_charge_at = null, updated_at = now()
   where user_id = auth.uid()
     and status in ('active', 'charging');
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 2) mark_people_read: only my own membership row, monotonic.
create or replace function public.mark_people_read(p_thread uuid, p_until timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or p_thread is null then return; end if;
  update public.people_thread_members
     set last_read_at = greatest(last_read_at, coalesce(p_until, now()))
   where thread_id = p_thread
     and user_id = auth.uid();
end;
$$;

-- people_read_state has the same shape; scope it to members of the thread.
create or replace function public.people_read_state(p_thread uuid)
returns table (user_id uuid, last_read_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, m.last_read_at
  from public.people_thread_members m
  where m.thread_id = p_thread
    and exists (
      select 1 from public.people_thread_members me
      where me.thread_id = p_thread and me.user_id = auth.uid()
    );
$$;

revoke all on function public.my_card_billing() from public, anon;
revoke all on function public.cancel_my_card_billing() from public, anon;
revoke all on function public.mark_people_read(uuid, timestamptz) from public, anon;
revoke all on function public.people_read_state(uuid) from public, anon;
grant execute on function public.my_card_billing() to authenticated;
grant execute on function public.cancel_my_card_billing() to authenticated;
grant execute on function public.mark_people_read(uuid, timestamptz) to authenticated;
grant execute on function public.people_read_state(uuid) to authenticated;

-- 3) Stale tasks: running jobs with no heartbeat/update for >24h are dead
-- (live ones heartbeat updated_at). Queued jobs are left alone (they may
-- be scheduled). Team items stuck active >7 days are interrupted.
update public.agent_jobs
   set status = 'failed',
       error = coalesce(error, 'interrupted: stale running job cleaned up Dec 28 2026'),
       updated_at = now()
 where status = 'running'
   and updated_at < now() - interval '24 hours';

do $$
begin
  if to_regclass('public.team_task_items') is not null then
    execute $q$
      update public.team_task_items
         set status = 'failed', updated_at = now()
       where status in ('running', 'in_progress', 'started')
         and updated_at < now() - interval '7 days'
    $q$;
  end if;
end $$;
