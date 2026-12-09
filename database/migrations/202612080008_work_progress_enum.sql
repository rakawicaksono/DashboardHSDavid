-- Run and commit this file before 009. Enum values cannot be used until commit.
begin;
do $$
declare kind record;
begin
  for kind in
    select distinct t.typtype,n.nspname,t.typname
    from pg_catalog.pg_attribute a join pg_catalog.pg_type t on t.oid=a.atttypid
    join pg_catalog.pg_namespace n on n.oid=t.typnamespace
    where not a.attisdropped and (
      (a.attrelid='public.products'::regclass and a.attname in ('design_status','title_status','upload_status'))
      or (a.attrelid='public.upload_records'::regclass and a.attname='status')
    )
  loop
    if kind.typtype='e' then
      execute format('alter type %I.%I add value if not exists %L',kind.nspname,kind.typname,'quantity_mismatch');
    elsif kind.typtype<>'b' or kind.typname not in ('text','varchar','bpchar') then
      raise exception 'Review unsupported work status type %.%',kind.nspname,kind.typname;
    end if;
  end loop;
end;
$$;
commit;

