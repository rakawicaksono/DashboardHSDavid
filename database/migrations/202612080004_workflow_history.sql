-- Optional staging migration after 001. No historical stages are inferred or seeded.
-- The UI continues to use existing product statuses until a stage editor is enabled.
begin;
create table public.qc_stage_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  product_id uuid not null references public.products(id),
  stage text not null check (stage in (
    'scraping', 'download_images', 'edit_images', 'edit_csv', 'quality_control', 'upload_inaproc', 'completed'
  )),
  status text not null check (status in ('not_started', 'in_progress', 'done', 'revision')),
  assigned_to uuid,
  actor_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (company_id, assigned_to) references public.company_members(company_id, user_id)
);
create index qc_stage_events_workspace_product_idx
  on public.qc_stage_events(company_id, product_id, created_at desc, id desc);
alter table public.qc_stage_events enable row level security;
revoke all on public.qc_stage_events from public, anon, authenticated;
grant select on public.qc_stage_events to authenticated;
grant insert (company_id, product_id, stage, status, assigned_to) on public.qc_stage_events to authenticated;

create policy qc_stage_events_read on public.qc_stage_events
for select to authenticated using (
  exists (select 1 from public.company_members m
    where m.company_id = qc_stage_events.company_id and m.user_id = (select auth.uid()))
);
create policy qc_stage_events_insert on public.qc_stage_events
for insert to authenticated with check (
  actor_id = (select auth.uid())
  and exists (select 1 from public.company_members m
    where m.company_id = qc_stage_events.company_id and m.user_id = (select auth.uid()) and m.role = 'admin')
  and exists (select 1 from public.products p
    where p.id = qc_stage_events.product_id and p.company_id = qc_stage_events.company_id)
);
commit;

