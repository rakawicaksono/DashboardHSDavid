-- Requires 007. Review image_work_reset_preflight.sql before staging deployment.
begin;

do $$
begin
  if to_regprocedure('qc_private.workspace_admin(uuid)') is null
     or to_regprocedure('qc_private.may_delete_image(uuid,uuid,uuid)') is null then
    raise exception 'Terapkan migrasi 007 terlebih dahulu.';
  end if;
  if exists (select 1 from pg_catalog.pg_class c
    where c.oid in ('public.products'::regclass,'public.image_assets'::regclass,'public.activity_logs'::regclass)
    and not c.relrowsecurity) then
    raise exception 'RLS harus aktif sebelum menerapkan reset pekerjaan.';
  end if;
end;
$$;

alter table public.products
  add column if not exists design_pic_name text,
  add column if not exists upload_pic_name text,
  add column if not exists design_notes text;

create table qc_private.work_pic_names (
  company_id uuid not null references public.companies(id),
  name text not null check (char_length(name) between 1 and 120)
);
create unique index qc_work_pic_names_unique on qc_private.work_pic_names(company_id,lower(name));
revoke all on qc_private.work_pic_names from public,anon,authenticated;

create function qc_private.protect_image_work_fields()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  new.design_pic_name:=nullif(btrim(new.design_pic_name),'');
  new.upload_pic_name:=nullif(btrim(new.upload_pic_name),'');
  new.design_notes:=nullif(btrim(new.design_notes),'');
  if tg_op='INSERT' then
    if new.design_pic_name is null and new.upload_pic_name is null and new.design_notes is null then return new; end if;
  elsif (old.design_pic_name,old.upload_pic_name,old.design_notes,old.company_id)
      is not distinct from (new.design_pic_name,new.upload_pic_name,new.design_notes,new.company_id) then
    return new;
  end if;
  if current_user in ('authenticated','anon') then
    if current_user='anon' or not qc_private.workspace_admin(new.company_id) then
      raise exception 'Hanya admin workspace yang dapat mengubah nama PIC dan catatan gambar.' using errcode='42501';
    end if;
    if tg_op='UPDATE' and not qc_private.workspace_admin(old.company_id) then
      raise exception 'Akses workspace sebelumnya tidak tersedia.' using errcode='42501';
    end if;
  end if;
  if char_length(new.design_pic_name)>120 or char_length(new.upload_pic_name)>120 then
    raise exception 'Nama PIC maksimal 120 karakter.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function qc_private.protect_image_work_fields() from public,anon,authenticated;
create trigger qc_protect_image_work_fields before insert or update of design_pic_name,upload_pic_name,design_notes,company_id
on public.products for each row execute function qc_private.protect_image_work_fields();

create function qc_private.remember_work_pic_names()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into qc_private.work_pic_names(company_id,name)
    select new.company_id,value.name from (values(new.design_pic_name),(new.upload_pic_name)) value(name)
    where value.name is not null on conflict do nothing;
  return new;
end;
$$;
revoke all on function qc_private.remember_work_pic_names() from public,anon,authenticated;
create trigger qc_remember_work_pic_names after insert or update of design_pic_name,upload_pic_name on public.products
for each row execute function qc_private.remember_work_pic_names();

insert into qc_private.work_pic_names(company_id,name)
select p.company_id,btrim(value.name) from public.products p
cross join lateral (values(p.design_pic_name),(p.upload_pic_name)) value(name)
where char_length(btrim(value.name)) between 1 and 120 on conflict do nothing;

create function qc_private.work_pic_names_for_admin(workspace uuid)
returns table(name text) language sql stable security definer set search_path=''
as $$
  select n.name from qc_private.work_pic_names n
  where n.company_id=workspace and qc_private.workspace_admin(workspace)
  order by lower(n.name),n.name limit 500;
$$;
revoke all on function qc_private.work_pic_names_for_admin(uuid) from public,anon;
grant execute on function qc_private.work_pic_names_for_admin(uuid) to authenticated;

create function public.qc_work_pic_names(workspace uuid)
returns table(name text) language sql stable security invoker set search_path=''
as $$ select * from qc_private.work_pic_names_for_admin(workspace); $$;
revoke all on function public.qc_work_pic_names(uuid) from public,anon;
grant execute on function public.qc_work_pic_names(uuid) to authenticated;

-- Serialize inserts and moves against deletion/reset on the same product, even
-- if the live foreign key uses different locking behavior.
create function qc_private.lock_image_work_product()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if tg_op='UPDATE' and (old.company_id,old.product_id) is distinct from (new.company_id,new.product_id) then
    perform 1 from public.products p where (p.company_id,p.id) in
      ((old.company_id,old.product_id),(new.company_id,new.product_id))
    order by p.company_id,p.id for key share;
  elsif tg_op='INSERT' then
    perform 1 from public.products p where p.company_id=new.company_id and p.id=new.product_id for key share;
  end if;
  return new;
end;
$$;
revoke all on function qc_private.lock_image_work_product() from public,anon,authenticated;
create trigger qc_lock_image_work_product before insert or update of product_id,company_id on public.image_assets
for each row execute function qc_private.lock_image_work_product();

create function qc_private.remove_image_work(workspace uuid,product uuid,asset uuid,expect_reset boolean)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid := auth.uid();
declare admin boolean := qc_private.workspace_admin(workspace);
declare owner_id uuid;
declare reset_work boolean;
declare timestamp_updates text;
begin
  if actor is null or (
    not admin and (asset is null or not qc_private.staff_image_delete_enabled(workspace))
  ) then raise exception 'Anda tidak berwenang menjalankan tindakan ini.' using errcode='42501'; end if;

  -- Lock before checking the active set of links or any assignment.
  perform 1 from public.products p where p.company_id=workspace and p.id=product for update;
  if not found then raise exception 'Produk tidak ditemukan di workspace aktif.' using errcode='42501'; end if;

  if asset is null then
    reset_work:=true;
  else
    select a.created_by into owner_id from public.image_assets a
      where a.company_id=workspace and a.product_id=product and a.id=asset for update;
    if not found or not coalesce(qc_private.may_delete_image(workspace,product,owner_id),false) then
      raise exception 'Link sudah tidak tersedia atau akses hapus ditolak.' using errcode='42501';
    end if;
    reset_work:=not exists (select 1 from public.image_assets a
      where a.company_id=workspace and a.product_id=product and a.id<>asset);
  end if;

  if reset_work is distinct from expect_reset then
    raise exception 'Daftar link telah berubah. Tutup konfirmasi dan periksa ulang sebelum menghapus.' using errcode='40001';
  end if;

  if to_regclass('public.qc_image_revisions') is not null then
    execute 'delete from public.qc_image_revisions r using public.image_assets a
      where r.asset_id=a.id and r.company_id=$1 and a.company_id=$1 and a.product_id=$2
      and ($3 is null or a.id=$3)' using workspace,product,asset;
  end if;
  delete from public.image_assets a where a.company_id=workspace and a.product_id=product and (asset is null or a.id=asset);

  if reset_work then
    select string_agg(format(', %I=null',col.attname),'') into timestamp_updates
    from pg_catalog.pg_attribute col where col.attrelid='public.products'::regclass
      and not col.attisdropped and col.attname in ('design_completed_at','design_done_at')
      and col.atttypid in ('timestamp'::regtype,'timestamptz'::regtype);
    execute 'update public.products set design_status=''not_started'', design_pic_name=null, design_notes=null'
      ||coalesce(timestamp_updates,'')||' where company_id=$1 and id=$2' using workspace,product;
    insert into public.activity_logs(company_id,actor_id,entity,entity_id,action)
    values (workspace,actor,'image_work',product,'UPDATE');
  end if;
end;
$$;
revoke all on function qc_private.remove_image_work(uuid,uuid,uuid,boolean) from public,anon;
grant execute on function qc_private.remove_image_work(uuid,uuid,uuid,boolean) to authenticated;

create function public.qc_remove_image_work(workspace uuid,product uuid,asset uuid,expect_reset boolean)
returns void language sql security invoker set search_path=''
as $$ select qc_private.remove_image_work(workspace,product,asset,expect_reset); $$;
revoke all on function public.qc_remove_image_work(uuid,uuid,uuid,boolean) from public,anon;
grant execute on function public.qc_remove_image_work(uuid,uuid,uuid,boolean) to authenticated;

-- All browser image deletes must use the guarded RPC. Other policies from 007 stay in place.
revoke delete on public.image_assets from authenticated,anon,public;

create function public.qc_image_work_features()
returns boolean language sql stable security invoker set search_path=''
as $$ select true; $$;
revoke all on function public.qc_image_work_features() from public,anon;
grant execute on function public.qc_image_work_features() to authenticated;

commit;

