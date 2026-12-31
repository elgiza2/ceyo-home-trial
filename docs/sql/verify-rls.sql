-- Read-only RLS check. Changes nothing. One run, one table of results.
select c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies,
  has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon_grant,
  has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') as signed_in_grant,
  case
    when not c.relrowsecurity and (has_table_privilege('anon', c.oid, 'select,insert,update,delete')
      or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete')) then 'EXPOSED'
    when exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname
      and (p.qual = 'true' or p.with_check = 'true') and p.roles && array['public','anon','authenticated']::name[]) then 'REVIEW open policy'
    else 'ok'
  end as verdict
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by verdict, table_name;
