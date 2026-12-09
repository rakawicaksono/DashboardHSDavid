-- Apply after 008 has committed. Review any pre-existing custom batch sync triggers first.
begin;
do $$
declare column_spec record;
begin
  for column_spec in
    select a.attrelid,a.attname,t.typname
    from pg_catalog.pg_attribute a join pg_catalog.pg_type t on t.oid=a.atttypid
    where not a.attisdropped and a.atttypmod>=4 and a.atttypmod-4<length('quantity_mismatch')
      and t.typname in ('varchar','bpchar') and (
        (a.attrelid='public.products'::regclass and a.attname in ('design_status','title_status','upload_status'))
        or (a.attrelid='public.upload_records'::regclass and a.attname='status')
      )
  loop
    execute format('alter table %s alter column %I type %s(%s)',column_spec.attrelid::regclass,column_spec.attname,
      case column_spec.typname when 'varchar' then 'varchar' else 'char' end,length('quantity_mismatch'));
  end loop;
end;
$$;

do $$
declare status_check record;
declare status_column record;
declare allowed boolean;
begin
  for status_column in
    select a.attrelid,a.attnum,a.attname,format_type(a.atttypid,a.atttypmod) as column_type
    from pg_catalog.pg_attribute a where not a.attisdropped and (
      (a.attrelid='public.products'::regclass and a.attname in ('design_status','title_status','upload_status'))
      or (a.attrelid='public.upload_records'::regclass and a.attname='status')
    )
  loop
    for status_check in
      select c.conname,c.conkey,c.convalidated,pg_get_expr(c.conbin,c.conrelid) as expression
      from pg_catalog.pg_constraint c where c.conrelid=status_column.attrelid and c.contype='c'
      and status_column.attnum=any(c.conkey)
    loop
      if cardinality(status_check.conkey)<>1 then
        raise exception 'Review multi-column status constraint %.%',status_column.attrelid::regclass,status_check.conname;
      end if;
      execute format('select (%s) is not false from (select %L::%s as %I) incoming',
        status_check.expression,'quantity_mismatch',status_column.column_type,status_column.attname) into allowed;
      if not allowed then
        execute format('alter table %s drop constraint %I, add constraint %I check ((%s) or %I::text=%L)%s',
          status_column.attrelid::regclass,status_check.conname,status_check.conname,status_check.expression,
          status_column.attname,'quantity_mismatch',case when status_check.convalidated then '' else ' not valid' end);
      end if;
    end loop;
  end loop;
end;
$$;

alter table public.products
  add column if not exists design_assigned_to uuid,
  add column if not exists upload_assigned_to uuid;

create schema if not exists qc_private;
revoke all on schema qc_private from public;

create function qc_private.validate_progress_assignees()
returns trigger language plpgsql security definer set search_path=''
as $$
declare assignee uuid;
declare api_request boolean := coalesce(current_setting('role',true),'') in ('authenticated','anon');
begin
  if tg_op='INSERT' then
    if new.design_assigned_to is null and new.upload_assigned_to is null then return new; end if;
  elsif (old.design_assigned_to,old.upload_assigned_to,old.company_id)
        is not distinct from (new.design_assigned_to,new.upload_assigned_to,new.company_id) then
    return new;
  end if;
  if (api_request or auth.uid() is not null) and not exists (
    select 1 from public.company_members m where m.company_id=new.company_id
    and m.user_id=(select auth.uid()) and m.role='admin'
  ) then raise exception 'Hanya admin workspace yang dapat mengubah PIC pekerjaan.' using errcode='42501'; end if;
  foreach assignee in array array[new.design_assigned_to,new.upload_assigned_to] loop
    if assignee is not null and not exists (
      select 1 from public.company_members m where m.company_id=new.company_id and m.user_id=assignee
    ) then raise exception 'PIC pekerjaan harus menjadi anggota workspace.' using errcode='23514'; end if;
  end loop;
  return new;
end;
$$;
revoke all on function qc_private.validate_progress_assignees() from public,anon,authenticated;
create trigger qc_validate_progress_assignees before insert or update of design_assigned_to,upload_assigned_to,company_id
on public.products for each row execute function qc_private.validate_progress_assignees();

-- Replace only the sync triggers shipped in migrations 003 and 007.
-- Any other triggers, including audit and delete guards, remain in place.
drop trigger if exists qc_batch_status on public.upload_records;
drop trigger if exists qc_sync_after_batch_delete on public.upload_records;
create function qc_private.sync_work_progress_batches()
returns trigger language plpgsql security definer set search_path=''
as $$
declare old_company uuid; old_product uuid; new_company uuid; new_product uuid; target record;
declare state public.products.upload_status%type;
begin
  if tg_op<>'INSERT' and lower(old.platform)='inaproc' then
    old_company:=old.company_id; old_product:=old.product_id;
  end if;
  if tg_op<>'DELETE' and lower(new.platform)='inaproc' then
    new_company:=new.company_id; new_product:=new.product_id;
  end if;
  for target in select distinct v.company_id,v.product_id
    from (values (old_company,old_product),(new_company,new_product)) v(company_id,product_id)
    where v.product_id is not null order by v.company_id,v.product_id
  loop
    perform 1 from public.products p where p.company_id=target.company_id and p.id=target.product_id for no key update;
    select b.status::text into state from public.upload_records b
    where b.company_id=target.company_id and b.product_id=target.product_id and lower(b.platform)='inaproc'
    order by case b.status::text when 'quantity_mismatch' then 0 when 'done' then 1 when 'revision' then 2
      when 'review' then 3 when 'ready' then 4 when 'in_progress' then 5 else 6 end,b.id limit 1;
    if not found then state:='not_started'; end if;
    update public.products p set upload_status=state
    where p.company_id=target.company_id and p.id=target.product_id and p.upload_status is distinct from state;
  end loop;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function qc_private.sync_work_progress_batches() from public,anon,authenticated;
create trigger qc_batch_work_progress after insert or delete or update of status,product_id,company_id,platform
on public.upload_records for each row execute function qc_private.sync_work_progress_batches();

create function public.qc_work_progress_features()
returns boolean language sql stable security invoker set search_path=''
as $$ select true; $$;
revoke all on function public.qc_work_progress_features() from public,anon;
grant execute on function public.qc_work_progress_features() to authenticated;

commit;

