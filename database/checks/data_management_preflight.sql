-- Run before applying 007. This script only inspects metadata.
begin read only;
select c.relname as table_name,c.relrowsecurity as rls_enabled
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in ('products','image_assets','upload_records','company_accounts','company_members','activity_logs');

select tablename,policyname,permissive,roles,cmd,qual,with_check
from pg_policies where schemaname='public'
and tablename in ('products','image_assets','upload_records','company_accounts','company_members','activity_logs');

select table_name,grantee,privilege_type from information_schema.table_privileges
where table_schema='public' and grantee in ('anon','authenticated','PUBLIC')
and table_name in ('products','image_assets','upload_records','company_accounts','company_members','activity_logs');

select conrelid::regclass as child_table,confrelid::regclass as parent_table,
       pg_catalog.pg_get_constraintdef(oid) as constraint_definition
from pg_catalog.pg_constraint where contype='f'
and confrelid in ('public.products'::regclass,'public.image_assets'::regclass,
                  'public.upload_records'::regclass,'public.company_accounts'::regclass);

select event_object_table,trigger_name,event_manipulation,action_timing,action_statement
from information_schema.triggers where event_object_schema='public'
and event_object_table in ('products','image_assets','upload_records','company_accounts')
order by event_object_table,event_manipulation,trigger_name;
rollback;

