-- Apply after migrations 007 and 010. Exposes only assigned PMP work stages.
begin;

do $$
begin
  if to_regprocedure('qc_private.workspace_admin(uuid)') is null
     or to_regclass('qc_private.work_pic_names') is null then
    raise exception 'Terapkan migrasi 007 dan 010 terlebih dahulu.';
  end if;
  if (select count(*) from public.companies where code='PMP')<>1 then
    raise exception 'Dashboard PKL memerlukan tepat satu workspace dengan kode PMP.';
  end if;
  if exists (
    select 1 from pg_catalog.pg_class c
    where c.oid in ('public.products'::regclass,'public.companies'::regclass)
      and not c.relrowsecurity
  ) then
    raise exception 'RLS harus aktif pada products dan companies.';
  end if;
end;
$$;

alter table public.products
  add column if not exists title_pic_name text,
  add column if not exists design_deadline date,
  add column if not exists title_deadline date,
  add column if not exists upload_deadline date;

create function qc_private.protect_intern_task_fields()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  new.design_pic_name:=nullif(btrim(new.design_pic_name),'');
  new.title_pic_name:=nullif(btrim(new.title_pic_name),'');
  new.upload_pic_name:=nullif(btrim(new.upload_pic_name),'');
  if tg_op='INSERT' then
    if new.design_pic_name is null and new.title_pic_name is null and new.upload_pic_name is null
       and new.design_deadline is null and new.title_deadline is null and new.upload_deadline is null then
      return new;
    end if;
  elsif (old.design_pic_name,old.title_pic_name,old.upload_pic_name,
         old.design_deadline,old.title_deadline,old.upload_deadline,old.company_id)
      is not distinct from
      (new.design_pic_name,new.title_pic_name,new.upload_pic_name,
       new.design_deadline,new.title_deadline,new.upload_deadline,new.company_id) then
    return new;
  end if;
  if current_user in ('authenticated','anon') then
    if current_user='anon' or not qc_private.workspace_admin(new.company_id) then
      raise exception 'Hanya admin workspace yang dapat mengubah tugas PKL.' using errcode='42501';
    end if;
    if tg_op='UPDATE' and not qc_private.workspace_admin(old.company_id) then
      raise exception 'Akses workspace sebelumnya tidak tersedia.' using errcode='42501';
    end if;
  end if;
  if char_length(new.design_pic_name)>120 or char_length(new.title_pic_name)>120
     or char_length(new.upload_pic_name)>120 then
    raise exception 'Nama panggilan PKL maksimal 120 karakter.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function qc_private.protect_intern_task_fields() from public,anon,authenticated;
create trigger qc_protect_intern_task_fields
before insert or update of design_pic_name,title_pic_name,upload_pic_name,
  design_deadline,title_deadline,upload_deadline,company_id on public.products
for each row execute function qc_private.protect_intern_task_fields();

create or replace function qc_private.remember_work_pic_names()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  insert into qc_private.work_pic_names(company_id,name)
    select new.company_id,value.name
    from (values(new.design_pic_name),(new.title_pic_name),(new.upload_pic_name)) value(name)
    where value.name is not null on conflict do nothing;
  return new;
end;
$$;
revoke all on function qc_private.remember_work_pic_names() from public,anon,authenticated;
drop trigger if exists qc_remember_work_pic_names on public.products;
create trigger qc_remember_work_pic_names
after insert or update of design_pic_name,title_pic_name,upload_pic_name on public.products
for each row execute function qc_private.remember_work_pic_names();

create function public.qc_public_intern_tasks()
returns table(product_id uuid,product_name text,intern_name text,stage text,status text,due_date date)
language plpgsql stable security definer set search_path=''
as $$
declare workspace uuid;
begin
  select company.id into strict workspace
  from public.companies company where company.code='PMP';

  return query
  select product.id,product.name,stage.intern_name,stage.stage,stage.status,stage.due_date
  from public.products product
  cross join lateral (values
    ('Desain'::text,product.design_pic_name,product.design_status::text,product.design_deadline,1),
    ('Edit judul'::text,product.title_pic_name,product.title_status::text,product.title_deadline,2),
    ('Upload'::text,product.upload_pic_name,product.upload_status::text,product.upload_deadline,3)
  ) stage(stage,intern_name,status,due_date,stage_order)
  where product.company_id=workspace
    and product.archived_at is null
    and nullif(btrim(stage.intern_name),'') is not null
  order by stage.due_date nulls last,product.name,stage.stage_order;
end;
$$;
revoke all on function public.qc_public_intern_tasks() from public,anon,authenticated;
grant execute on function public.qc_public_intern_tasks() to anon;

commit;
