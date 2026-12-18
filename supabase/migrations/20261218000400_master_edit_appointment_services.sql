-- A master can change the services of an existing visit (owner feedback
-- 18.12: a booking was made with the wrong service). The visit keeps its
-- start, client, status and discount; its lines, duration, end and price are
-- recomputed as at booking time. Repeats of a service are allowed, as in
-- create_master_booking_with_services. For an upcoming visit a longer
-- duration must still fit: when it overlaps another booking or leaves the
-- schedule, the master may confirm it (p_allow_overlap) as for a move.

create function public.update_master_appointment_services(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_service_ids uuid[],
  p_price_amounts numeric[] default null,
  p_allow_overlap boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_first_service_id uuid;
  v_service_count integer;
  v_duration integer;
  v_currency char(3);
  v_currency_count integer;
  v_buffer_before integer;
  v_buffer_after integer;
  v_service_name text;
  v_line_prices numeric[];
  v_list_total numeric;
  v_final_total numeric;
  v_amount_discount numeric := 0;
  v_is_active boolean;
  v_overlaps boolean := false;
  v_occupied tstzrange;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_service_ids is null
     or cardinality(p_service_ids) < 1
     or cardinality(p_service_ids) > 20
     or array_position(p_service_ids, null) is not null then
    raise exception 'Select between 1 and 20 services';
  end if;

  select * into v_appointment
    from public.appointments a
   where a.id = p_appointment_id
     and a.workspace_id = p_workspace_id
   for update;
  if v_appointment.id is null then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;
  if v_appointment.status in ('cancelled_by_master', 'cancelled_by_customer') then
    raise exception 'A cancelled appointment cannot be changed';
  end if;
  v_is_active := v_appointment.status in ('pending', 'confirmed');

  select (array_agg(s.id order by requested.position))[1],
         count(*)::integer,
         sum(s.duration_minutes)::integer,
         (array_agg(s.currency order by requested.position))[1],
         count(distinct s.currency)::integer,
         (array_agg(s.buffer_before_minutes order by requested.position))[1],
         (array_agg(s.buffer_after_minutes order by requested.position))[
           cardinality(p_service_ids)
         ],
         string_agg(s.name, ' + ' order by requested.position)
    into v_first_service_id, v_service_count, v_duration,
         v_currency, v_currency_count, v_buffer_before,
         v_buffer_after, v_service_name
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id
     and s.workspace_id = p_workspace_id
     and s.is_active
     and s.archived_at is null;

  if v_service_count <> cardinality(p_service_ids)
     or v_currency_count <> 1
     or v_duration not between 1 and 1440 then
    raise exception 'One or more selected services are unavailable';
  end if;

  select p.line_prices, p.list_total
    into v_line_prices, v_list_total
    from private.price_master_booking_lines(
      p_workspace_id, p_service_ids, p_price_amounts, null
    ) p;

  -- Keep the visit's discount: a percent applies to the new total, an
  -- amount (list minus final, no percent) stays the same amount.
  if v_appointment.discount_percent is null
     and v_appointment.list_price_amount_snapshot is not null then
    v_amount_discount := greatest(
      v_appointment.list_price_amount_snapshot
        - v_appointment.price_amount_snapshot,
      0
    );
  end if;
  v_final_total := case
    when v_appointment.discount_percent is not null then
      round(v_list_total * (100 - v_appointment.discount_percent) / 100, 2)
    else greatest(v_list_total - v_amount_discount, 0)
  end;

  if v_is_active then
    v_occupied := tstzrange(
      v_appointment.starts_at - make_interval(mins => v_buffer_before),
      v_appointment.starts_at + make_interval(
        mins => v_duration + v_buffer_after
      ),
      '[)'
    );
    v_overlaps := exists (
      select 1 from public.appointments other
       where other.workspace_id = p_workspace_id
         and other.id <> v_appointment.id
         and other.status in ('pending', 'confirmed')
         and other.occupied_range && v_occupied
    );
    if v_overlaps and not coalesce(p_allow_overlap, false) then
      raise exception 'Selected time is no longer available';
    end if;
  end if;

  delete from public.appointment_services
   where appointment_id = v_appointment.id;

  insert into public.appointment_services (
    appointment_id, workspace_id, position, service_id,
    service_name_snapshot, duration_minutes_snapshot, price_amount_snapshot,
    currency_snapshot, buffer_before_minutes_snapshot,
    buffer_after_minutes_snapshot
  )
  select
    v_appointment.id, p_workspace_id, requested.position, s.id, s.name,
    s.duration_minutes, v_line_prices[requested.position], s.currency,
    s.buffer_before_minutes, s.buffer_after_minutes
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id
     and s.workspace_id = p_workspace_id;

  begin
    update public.appointments
       set service_id = v_first_service_id,
           service_name_snapshot = v_service_name,
           duration_minutes_snapshot = v_duration,
           price_amount_snapshot = v_final_total,
           list_price_amount_snapshot = v_list_total,
           currency_snapshot = v_currency,
           buffer_before_minutes_snapshot = v_buffer_before,
           buffer_after_minutes_snapshot = v_buffer_after,
           ends_at = starts_at + make_interval(mins => v_duration),
           overlap_allowed = case
             when v_is_active and coalesce(p_allow_overlap, false)
               then true
             else overlap_allowed
           end
     where id = v_appointment.id
    returning * into v_appointment;
  exception
    when exclusion_violation then
      raise exception 'Selected time is no longer available';
    when raise_exception then
      -- Leaving the day's hours or entering a personal block needs the same
      -- confirmation as an overlap.
      if sqlerrm like 'Selected time%' then
        raise exception 'Selected time is no longer available';
      end if;
      raise;
  end;

  return jsonb_build_object(
    'id', v_appointment.id,
    'endsAt', v_appointment.ends_at,
    'durationMinutes', v_appointment.duration_minutes_snapshot,
    'serviceName', v_appointment.service_name_snapshot,
    'priceAmount', v_appointment.price_amount_snapshot,
    'listPriceAmount', v_appointment.list_price_amount_snapshot,
    'discountPercent', v_appointment.discount_percent,
    'overlapAllowed', v_appointment.overlap_allowed
  );
end;
$$;

revoke all on function public.update_master_appointment_services(
  uuid, uuid, uuid[], numeric[], boolean
) from public, anon;
grant execute on function public.update_master_appointment_services(
  uuid, uuid, uuid[], numeric[], boolean
) to authenticated;
