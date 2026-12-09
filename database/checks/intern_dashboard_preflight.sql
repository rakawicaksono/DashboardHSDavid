-- Read-only checks before applying migration 011 in staging.
select count(*)=1 as exactly_one_pmp_workspace
from public.companies where code='PMP';

select table_name,column_name,data_type
from information_schema.columns
where table_schema='public' and table_name='products'
  and column_name in ('company_id','name','design_status','title_status','upload_status',
                      'design_pic_name','upload_pic_name','archived_at')
order by ordinal_position;

select c.relname as table_name,c.relrowsecurity as rls_enabled
from pg_catalog.pg_class c
where c.oid in ('public.products'::regclass,'public.companies'::regclass)
order by c.relname;

select to_regprocedure('qc_private.workspace_admin(uuid)') is not null as workspace_admin_ready,
       to_regclass('qc_private.work_pic_names') is not null as pic_name_registry_ready;

select p.oid::regprocedure as function_name,
       has_function_privilege('anon',p.oid,'execute') as anon_can_execute
from pg_catalog.pg_proc p
where p.oid=to_regprocedure('public.qc_public_intern_tasks()');
