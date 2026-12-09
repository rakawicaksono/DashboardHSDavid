-- Review data_management_preflight.sql and test with separate staging roles first.
begin;

do $$
declare target regclass;
begin
  foreach target in array array['public.products'::regclass,'public.image_assets'::regclass,
    'public.upload_records'::regclass,'public.company_accounts'::regclass,'public.activity_logs'::regclass]
  loop
    if not (select relrowsecurity from pg_catalog.pg_class where oid=target) then
      raise exception 'Expected RLS to be enabled on %',target;
    end if;
  end loop;
  if exists (
    select 1 from pg_catalog.pg_constraint c
    where c.contype='f' and c.confdeltype in ('c','n','d')
      and c.confrelid in ('public.image_assets'::regclass,'public.upload_records'::regclass,'public.company_accounts'::regclass)
      and not (c.confrelid='public.image_assets'::regclass and c.conrelid=to_regclass('public.qc_image_revisions') and c.confdeltype='c')
  ) then raise exception 'Review dependent foreign keys before enabling DELETE.'; end if;
end;
$$;

create schema if not exists qc_private;
revoke all on schema qc_private from public;
grant usage on schema qc_private to authenticated;

alter table public.products add column if not exists archived_at timestamptz;

create table qc_private.staff_image_delete_workspaces (
  company_id uuid primary key references public.companies(id)
);
revoke all on qc_private.staff_image_delete_workspaces from public,anon,authenticated;

create function qc_private.workspace_admin(workspace uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (select 1 from public.company_members m
    where m.company_id=workspace and m.user_id=(select auth.uid()) and m.role='admin');
$$;

create function qc_private.staff_image_delete_enabled(workspace uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (select 1 from public.company_members m
    join qc_private.staff_image_delete_workspaces enabled on enabled.company_id=m.company_id
    where m.company_id=workspace and m.user_id=(select auth.uid()) and m.role='staff');
$$;

create function qc_private.may_delete_image(workspace uuid, product uuid, owner_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select qc_private.workspace_admin(workspace) or (
    owner_id=(select auth.uid()) and qc_private.staff_image_delete_enabled(workspace)
    and exists (select 1 from public.products p where p.company_id=workspace
      and p.id=product and p.assigned_to=(select auth.uid()))
  );
$$;

revoke all on function qc_private.workspace_admin(uuid),qc_private.staff_image_delete_enabled(uuid),
  qc_private.may_delete_image(uuid,uuid,uuid) from public,anon;
grant execute on function qc_private.workspace_admin(uuid),qc_private.staff_image_delete_enabled(uuid),
  qc_private.may_delete_image(uuid,uuid,uuid) to authenticated;

create function public.qc_data_management(workspace uuid)
returns jsonb language sql stable security invoker set search_path=''
as $$
  select jsonb_build_object('manage',qc_private.workspace_admin(workspace),
    'delete_own_images',qc_private.staff_image_delete_enabled(workspace));
$$;
revoke all on function public.qc_data_management(uuid) from public,anon;
grant execute on function public.qc_data_management(uuid) to authenticated;

grant delete on public.image_assets,public.upload_records,public.company_accounts to authenticated;
revoke delete on public.image_assets,public.upload_records,public.company_accounts from anon,public;
revoke delete on public.products,public.activity_logs from authenticated,anon,public;
create policy qc_no_product_delete on public.products as restrictive for delete to authenticated,anon using (false);
create policy qc_no_activity_delete on public.activity_logs as restrictive for delete to authenticated,anon using (false);

-- A restrictive check also caps any legacy permissive DELETE/ALL policy.
create policy qc_asset_delete_grant on public.image_assets for delete to authenticated
  using (qc_private.may_delete_image(company_id,product_id,created_by));
create policy qc_asset_delete_limit on public.image_assets as restrictive for delete to authenticated
  using (qc_private.may_delete_image(company_id,product_id,created_by));
create policy qc_batch_delete_grant on public.upload_records for delete to authenticated
  using (qc_private.workspace_admin(company_id));
create policy qc_batch_delete_limit on public.upload_records as restrictive for delete to authenticated
  using (qc_private.workspace_admin(company_id));
create policy qc_account_delete_grant on public.company_accounts for delete to authenticated
  using (qc_private.workspace_admin(company_id));
create policy qc_account_delete_limit on public.company_accounts as restrictive for delete to authenticated
  using (qc_private.workspace_admin(company_id));

create function qc_private.protect_product_archive()
returns trigger language plpgsql security definer set search_path=''
as $$
declare api_request boolean := coalesce(current_setting('role',true),'') in ('authenticated','anon');
begin
  if tg_op='INSERT' then
    if new.archived_at is null then return new; end if;
  elsif old.archived_at is not distinct from new.archived_at then
    return new;
  elsif (api_request or auth.uid() is not null) and not qc_private.workspace_admin(old.company_id) then
    raise exception 'Hanya admin workspace yang dapat mengarsipkan produk.' using errcode='42501';
  end if;
  if (api_request or auth.uid() is not null) and not qc_private.workspace_admin(new.company_id) then
    raise exception 'Hanya admin workspace yang dapat mengarsipkan produk.' using errcode='42501';
  end if;
  if new.archived_at is not null then new.archived_at=statement_timestamp(); end if;
  return new;
end;
$$;
revoke all on function qc_private.protect_product_archive() from public,anon,authenticated;
create trigger qc_protect_product_archive before insert or update of archived_at on public.products
for each row execute function qc_private.protect_product_archive();

create function qc_private.protect_note_clear()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if coalesce(old.notes,'')='' or coalesce(new.notes,'')<>'' then return new; end if;
  if auth.uid() is null and coalesce(current_setting('role',true),'') not in ('authenticated','anon') then return new; end if;
  if qc_private.workspace_admin(old.company_id) and old.company_id=new.company_id then return new; end if;
  if tg_table_name='upload_records' then
    if old.company_id=new.company_id and old.product_id=new.product_id
       and old.created_by=(select auth.uid()) and new.created_by=old.created_by
       and exists (select 1 from public.company_members m where m.company_id=old.company_id
                   and m.user_id=(select auth.uid()) and m.role='staff')
       and exists (select 1 from public.products p where p.id=old.product_id
                   and p.company_id=old.company_id and p.assigned_to=(select auth.uid())) then return new; end if;
  end if;
  raise exception 'Anda tidak berwenang menghapus catatan ini.' using errcode='42501';
end;
$$;
revoke all on function qc_private.protect_note_clear() from public,anon,authenticated;
create trigger qc_protect_product_note before update of notes on public.products
for each row execute function qc_private.protect_note_clear();
create trigger qc_protect_batch_note before update of notes on public.upload_records
for each row execute function qc_private.protect_note_clear();

create function qc_private.sync_after_batch_delete()
returns trigger language plpgsql security definer set search_path=''
as $$
declare current_state public.products.upload_status%type;
begin
  if lower(old.platform) is distinct from 'inaproc' then return old; end if;
  perform 1 from public.products p where p.id=old.product_id and p.company_id=old.company_id for no key update;
  select b.status::text into current_state from public.upload_records b
  where b.product_id=old.product_id and b.company_id=old.company_id and lower(b.platform)='inaproc'
  order by case b.status::text when 'done' then 1 when 'revision' then 2 when 'review' then 3
    when 'ready' then 4 when 'in_progress' then 5 else 6 end, b.id limit 1;
  if not found then current_state:='not_started'; end if;
  update public.products p set upload_status=current_state
    where p.id=old.product_id and p.company_id=old.company_id and p.upload_status is distinct from current_state;
  return old;
end;
$$;
revoke all on function qc_private.sync_after_batch_delete() from public,anon,authenticated;
create trigger qc_sync_after_batch_delete after delete on public.upload_records
for each row execute function qc_private.sync_after_batch_delete();

-- Audit fallback runs after ordinary audit triggers. Log identifiers only.
create function qc_private.audit_data_management()
returns trigger language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid();
begin
  if tg_op='UPDATE' then
    if tg_table_name='products' then
      if old.archived_at is not distinct from new.archived_at and
         (old.notes is not distinct from new.notes or coalesce(new.notes,'')<>'') then return new; end if;
    elsif old.notes is not distinct from new.notes or coalesce(new.notes,'')<>'' then
      return new;
    end if;
  end if;
  if not exists (
    select 1 from public.activity_logs log
    where log.company_id=old.company_id and log.actor_id is not distinct from actor
      and log.entity=tg_table_name and log.entity_id=old.id and log.action::text=tg_op
      and log.created_at>=transaction_timestamp()
  ) then
    if tg_op='DELETE' then
      insert into public.activity_logs(company_id,actor_id,entity,entity_id,action)
      values (old.company_id,actor,tg_table_name,old.id,'DELETE');
    else
      insert into public.activity_logs(company_id,actor_id,entity,entity_id,action)
      values (old.company_id,actor,tg_table_name,old.id,'UPDATE');
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function qc_private.audit_data_management() from public,anon,authenticated;
create trigger zz_qc_audit_product_management after update of archived_at,notes on public.products
for each row execute function qc_private.audit_data_management();
create trigger zz_qc_audit_image_delete after delete on public.image_assets
for each row execute function qc_private.audit_data_management();
create trigger zz_qc_audit_batch_management after delete or update of notes on public.upload_records
for each row execute function qc_private.audit_data_management();
create trigger zz_qc_audit_account_delete after delete on public.company_accounts
for each row execute function qc_private.audit_data_management();

commit;

