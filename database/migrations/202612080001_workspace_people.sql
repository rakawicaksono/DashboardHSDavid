-- Review and run as the project owner. Existing RLS stays in place.
begin;
create schema if not exists qc_private;
revoke all on schema qc_private from public;
grant usage on schema qc_private to authenticated;

create function qc_private.workspace_people(workspace uuid)
returns table(id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select member.user_id, coalesce(nullif(profile.full_name, ''), member.user_id::text)
  from public.company_members member
  left join public.profiles profile on profile.id = member.user_id
  where member.company_id = workspace
    and exists (
      select 1 from public.company_members viewer
      where viewer.company_id = workspace and viewer.user_id = (select auth.uid())
    )
  order by 2, 1;
$$;
revoke all on function qc_private.workspace_people(uuid) from public, anon;
grant execute on function qc_private.workspace_people(uuid) to authenticated;

create function public.qc_workspace_people(workspace uuid)
returns table(id uuid, name text)
language sql stable security invoker set search_path = ''
as $$ select * from qc_private.workspace_people(workspace); $$;
revoke all on function public.qc_workspace_people(uuid) from public, anon;
grant execute on function public.qc_workspace_people(uuid) to authenticated;
commit;

