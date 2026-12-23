-- A discount on one service of a visit (owner feedback 23.12: price, discount
-- and total per service). price_amount_snapshot stays the final line price, so
-- totals, finance and the visit discount keep working unchanged;
-- list_price_amount_snapshot keeps the line price before its own discount.
-- Null means the line has no discount.
alter table public.appointment_services
  add column list_price_amount_snapshot numeric(10, 2),
  add constraint appointment_services_list_price_check check (
    list_price_amount_snapshot is null
    or list_price_amount_snapshot > price_amount_snapshot
  );

-- Records the prices before discount of the lines, in line order, on visits
-- that were just created or edited. A list price that is not above the line
-- price means no discount. The final prices are never touched here.
create function public.set_master_appointment_line_list_prices(
  p_workspace_id uuid,
  p_appointment_ids uuid[],
  p_list_prices numeric[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_appointment_ids is null or cardinality(p_appointment_ids) = 0 then
    return 0;
  end if;
  if cardinality(p_appointment_ids) > 200 then
    raise exception 'Too many appointments';
  end if;
  if p_list_prices is null or exists (
    select 1 from unnest(p_list_prices) as requested(price)
     where requested.price is null
        or requested.price < 0
        or requested.price > 1000000
        or requested.price <> round(requested.price, 2)
  ) then
    raise exception 'Price must be between 0 and 1000000 with at most 2 decimals';
  end if;

  -- Same order as the other visit changes: the visit row is locked first.
  perform a.id
    from public.appointments a
   where a.workspace_id = p_workspace_id
     and a.id = any (p_appointment_ids)
   order by a.id
   for update;

  if exists (
    select 1
      from unnest(p_appointment_ids) as requested(id)
     where (
       select count(*)
         from public.appointment_services aps
        where aps.appointment_id = requested.id
          and aps.workspace_id = p_workspace_id
     ) <> cardinality(p_list_prices)
  ) then
    raise exception 'Price list must match the services of the visit';
  end if;

  with priced as (
    select aps.appointment_id, aps.position,
           p_list_prices[
             row_number() over (
               partition by aps.appointment_id order by aps.position
             )
           ] as list_price
      from public.appointment_services aps
     where aps.workspace_id = p_workspace_id
       and aps.appointment_id = any (p_appointment_ids)
  )
  update public.appointment_services aps
     set list_price_amount_snapshot = case
           when priced.list_price > aps.price_amount_snapshot
             then priced.list_price
         end
    from priced
   where aps.appointment_id = priced.appointment_id
     and aps.position = priced.position;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.set_master_appointment_line_list_prices(
  uuid, uuid[], numeric[]
) from public, anon;
grant execute on function public.set_master_appointment_line_list_prices(
  uuid, uuid[], numeric[]
) to authenticated;

-- The lines of a visit gain the price before discount; the other columns are
-- unchanged, so older app versions keep working.
drop function public.list_master_appointment_services(uuid, uuid);
create function public.list_master_appointment_services(
  p_workspace_id uuid,
  p_appointment_id uuid
)
returns table (
  "position" integer,
  service_id uuid,
  service_name text,
  duration_minutes integer,
  price_amount numeric,
  currency text,
  list_price_amount numeric
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.appointments a
     where a.id = p_appointment_id
       and a.workspace_id = p_workspace_id
  ) then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;

  return query
  select aps.position, aps.service_id, aps.service_name_snapshot,
         aps.duration_minutes_snapshot, aps.price_amount_snapshot,
         aps.currency_snapshot::text, aps.list_price_amount_snapshot
    from public.appointment_services aps
   where aps.appointment_id = p_appointment_id
     and aps.workspace_id = p_workspace_id
   order by aps.position;
end;
$$;

revoke all on function public.list_master_appointment_services(uuid, uuid)
  from public, anon;
grant execute on function public.list_master_appointment_services(uuid, uuid)
  to authenticated;

notify pgrst, 'reload schema';
