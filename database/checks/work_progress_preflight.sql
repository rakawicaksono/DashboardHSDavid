-- Read-only inventory before migrations 008 and 009.
select table_name,column_name,data_type,udt_schema,udt_name,character_maximum_length
from information_schema.columns where table_schema='public'
and table_name in ('products','upload_records')
and column_name in ('design_status','title_status','upload_status','status','assigned_to',
                    'design_assigned_to','upload_assigned_to','notes','quantity','uploaded_at','csv_url','proof_url');
select c.conrelid::regclass as table_name,c.conname,pg_get_constraintdef(c.oid)
from pg_catalog.pg_constraint c where c.conrelid in ('public.products'::regclass,'public.upload_records'::regclass,'public.company_members'::regclass)
and c.contype in ('c','f','u','p');
select n.nspname,t.typname,e.enumlabel from pg_catalog.pg_type t
join pg_catalog.pg_namespace n on n.oid=t.typnamespace join pg_catalog.pg_enum e on e.enumtypid=t.oid
where t.oid in (
 select a.atttypid from pg_catalog.pg_attribute a where a.attrelid in ('public.products'::regclass,'public.upload_records'::regclass)
 and a.attname in ('design_status','title_status','upload_status','status')
) order by n.nspname,t.typname,e.enumsortorder;
select tablename,policyname,cmd,roles,qual,with_check from pg_policies where schemaname='public'
and tablename in ('products','upload_records','image_assets','company_members');
select tgrelid::regclass as table_name,tgname,pg_get_triggerdef(oid) from pg_catalog.pg_trigger
where tgrelid in ('public.upload_records'::regclass,'public.products'::regclass) and not tgisinternal;

