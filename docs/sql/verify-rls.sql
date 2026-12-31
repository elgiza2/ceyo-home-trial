-- Read-only RLS/RPC check. Changes nothing.
-- 1) Public tables with RLS off (expect no rows).
select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity order by 1;
-- 2) Policies that let anyone through (review every row).
select tablename, policyname, roles, cmd, qual, with_check from pg_policies
where schemaname = 'public' and (qual = 'true' or with_check = 'true') order by 1, 2;
-- 3) SECURITY DEFINER functions callable without signing in (review every row).
select p.proname, pg_get_function_identity_arguments(p.oid) as args, p.proconfig
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
order by 1;
