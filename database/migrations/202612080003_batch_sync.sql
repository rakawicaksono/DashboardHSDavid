-- Apply after workspace_people. Review existing triggers and enum values before applying.
-- Batch data from INAPROC takes precedence over a manually entered product upload status
-- when a batch changes. Any completed batch marks the product done. Otherwise priority is
-- revision, review, ready, in_progress, then not_started. Existing products are not backfilled.
begin;
create function qc_private.sync_batch_status()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare previous_company uuid; previous_product uuid; target record;
        current_state public.products.upload_status%type;
begin
  if tg_op = 'UPDATE' then
    previous_company := old.company_id;
    previous_product := old.product_id;
  end if;
  for target in
    select distinct pair.company_id, pair.product_id
    from (values (new.company_id, new.product_id), (previous_company, previous_product))
      pair(company_id, product_id)
    where pair.product_id is not null
    order by pair.company_id, pair.product_id
  loop
    perform 1 from public.products p
      where p.id = target.product_id and p.company_id = target.company_id for no key update;
    select batch.status::text into current_state
    from public.upload_records batch
    where batch.company_id = target.company_id and batch.product_id = target.product_id
      and lower(batch.platform) = 'inaproc'
    order by case batch.status::text when 'done' then 1 when 'revision' then 2
      when 'review' then 3 when 'ready' then 4 when 'in_progress' then 5 else 6 end, batch.id
    limit 1;
    if not found then current_state := 'not_started'; end if;
    update public.products p set upload_status = current_state
      where p.id = target.product_id and p.company_id = target.company_id
        and p.upload_status is distinct from current_state;
  end loop;
  return new;
end;
$$;
revoke all on function qc_private.sync_batch_status() from public, anon, authenticated;
create trigger qc_batch_status
after insert or update of status, product_id, company_id, platform on public.upload_records
for each row execute function qc_private.sync_batch_status();
commit;

