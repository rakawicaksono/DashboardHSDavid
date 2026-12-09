-- Optional after 001. Saves future link versions without backfilling older revisions.
begin;
create table public.qc_image_revisions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  asset_id uuid not null references public.image_assets(id) on delete cascade,
  asset_type text not null,
  label text,
  url text not null,
  revision integer not null,
  replaced_at timestamptz not null default now(),
  replaced_by uuid
);
create index qc_image_revisions_workspace_asset_idx
  on public.qc_image_revisions(company_id, asset_id, revision desc);
alter table public.qc_image_revisions enable row level security;
revoke all on public.qc_image_revisions from public, anon, authenticated;
grant select on public.qc_image_revisions to authenticated;
create policy qc_image_revisions_read on public.qc_image_revisions
for select to authenticated using (
  exists (select 1 from public.image_assets asset
    where asset.id = qc_image_revisions.asset_id and asset.company_id = qc_image_revisions.company_id)
);
create function qc_private.capture_image_revision()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (old.url, old.asset_type, old.label) is distinct from (new.url, new.asset_type, new.label) then
    insert into public.qc_image_revisions (company_id, asset_id, asset_type, label, url, revision, replaced_by)
    values (old.company_id, old.id, old.asset_type::text, old.label, old.url, coalesce(old.revision, 1), auth.uid());
    new.revision := coalesce(old.revision, 1) + 1;
  else
    new.revision := old.revision;
  end if;
  return new;
end;
$$;
revoke all on function qc_private.capture_image_revision() from public, anon, authenticated;
create trigger qc_capture_image_revision
before update on public.image_assets
for each row execute function qc_private.capture_image_revision();
commit;

