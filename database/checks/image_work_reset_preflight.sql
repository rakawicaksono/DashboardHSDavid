-- Read-only inspection for migration 010.
select table_name,column_name,data_type,is_nullable from information_schema.columns
where table_schema='public' and table_name in ('products','image_assets','qc_image_revisions','activity_logs')
and (table_name<>'products' or column_name in ('id','company_id','assigned_to','design_status',
  'notes','design_notes','design_pic_name','upload_pic_name','design_completed_at','design_done_at'))
order by table_name,ordinal_position;
select c.conrelid::regclass as child,c.confrelid::regclass as parent,pg_get_constraintdef(c.oid)
from pg_catalog.pg_constraint c where c.contype='f' and c.confrelid in ('public.products'::regclass,'public.image_assets'::regclass);
select tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='public' and tablename in ('products','image_assets','qc_image_revisions','activity_logs');
select tgrelid::regclass,tgname,pg_get_triggerdef(oid) from pg_catalog.pg_trigger
where tgrelid in ('public.products'::regclass,'public.image_assets'::regclass) and not tgisinternal;
select to_regprocedure('qc_private.workspace_admin(uuid)') as admin_check,
       to_regprocedure('qc_private.may_delete_image(uuid,uuid,uuid)') as image_delete_check;

