-- Vehicle images can be hidden from the public site without deleting them,
-- and admins can save a whole new gallery order in one call.

alter table public.vehicle_images add column if not exists is_hidden boolean not null default false;

-- Visitors (and signed-in customers) see only visible images of published
-- vehicles; admins still see everything, hidden ones included.
drop policy if exists images_public_read on public.vehicle_images;
create policy images_public_read on public.vehicle_images for select to anon, authenticated
  using (
    public.is_admin()
    or (
      not is_hidden
      and exists (select 1 from public.vehicles v where v.id = vehicle_id and v.status = 'published')
    )
  );

-- Save a vehicle's gallery order: p_ids lists its image ids, first = main photo.
-- Runs with the caller's rights, so RLS (admin-only writes) still applies.
create or replace function public.reorder_vehicle_images(p_vehicle_id uuid, p_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  changed integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can reorder images' using errcode = '42501';
  end if;
  update public.vehicle_images i
     set sort_order = o.ord - 1
    from unnest(p_ids) with ordinality as o(id, ord)
   where i.id = o.id
     and i.vehicle_id = p_vehicle_id
     and i.sort_order is distinct from (o.ord - 1)::integer;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke execute on function public.reorder_vehicle_images(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_vehicle_images(uuid, uuid[]) to authenticated;
