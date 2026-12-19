-- Read-only DB audit: tables without RLS, permissive policies, missing PKs.
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' order by c.relrowsecurity, c.relname;
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public'
  and (qual='true' or with_check='true') order by tablename, policyname;
select t.table_name from information_schema.tables t
where t.table_schema='public' and t.table_type='BASE TABLE'
  and not exists (select 1 from information_schema.table_constraints tc
    where tc.table_schema='public' and tc.table_name=t.table_name
      and tc.constraint_type='PRIMARY KEY')
order by t.table_name;
