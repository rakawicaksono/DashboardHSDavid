-- Optional company profile fields. Keep existing company grants and RLS.
begin;
alter table public.companies
  add column if not exists logo_url text,
  add column if not exists contact_info text,
  add column if not exists address text,
  add column if not exists website_url text,
  add column if not exists operational_info text,
  add column if not exists internal_notes text;
commit;

