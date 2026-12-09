-- Optional, owner-managed position for workspaces with custom product ordering.
-- Existing PMP rows continue to use their product codes.
begin;
alter table public.products add column if not exists sort_order integer;
create unique index if not exists products_company_sort_order_unique
 on public.products (company_id, sort_order) where sort_order is not null;
commit;

