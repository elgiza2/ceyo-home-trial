-- Archive QA/Test/Verify bots from the app list. Nothing is deleted; fully reversible.
-- Run in the Supabase SQL editor, one step at a time. The app build must include visibleBots.
-- Replace OWNER_UUID with the owner's user id (auth.users.id).

-- STEP 1 (read only): review candidates. Keep this output.
with o as (select 'OWNER_UUID'::uuid as id)
select b.id, b.name, b.created_at, b.look->>'hidden' as hidden
from public.bots b, o
where b.owner_id = o.id
  and b.name ~* '\m(qa|test|verify)'
  and b.id is distinct from (select primary_bot_id from public.profiles where id = o.id)
  and not exists (select 1 from public.bot_groups g where g.coordinator_id = b.id)
  and not exists (select 1 from public.bot_group_members m where m.bot_id = b.id)
order by b.created_at;

-- STEP 2 (write): paste only the reviewed ids from step 1.
-- update public.bots
-- set look = jsonb_set(coalesce(look::jsonb, '{}'::jsonb), '{hidden}', 'true'::jsonb)
-- where owner_id = 'OWNER_UUID'::uuid and id in ('ID_1', 'ID_2')
-- returning id, name;

-- REVERT: same ids.
-- update public.bots set look = look::jsonb - 'hidden'
-- where owner_id = 'OWNER_UUID'::uuid and id in ('ID_1', 'ID_2')
-- returning id, name;
