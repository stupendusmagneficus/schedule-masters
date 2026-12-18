-- A master can add the same service more than once to one booking (for
-- example two manicures for a mother and a daughter). Each repeat is its own
-- line in appointment_services with its own position, so durations and
-- prices add up as for different services. Online booking keeps one of each
-- service: create_public_booking_with_services still rejects repeats.

create or replace function private.calculate_available_slots_for_services(p_workspace_id uuid, p_service_ids uuid[], p_date date, p_booking_interval_override integer)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_timezone text;
  v_booking_interval_minutes integer;
  v_duration integer;
  v_buffer_before integer;
  v_buffer_after integer;
  v_service_count integer;
  v_currency_count integer;
  v_service_interval_minutes integer;
begin
  if p_service_ids is null
     or cardinality(p_service_ids) < 1
     or cardinality(p_service_ids) > 20
     or p_date is null then
    return;
  end if;

  select w.timezone, w.booking_interval_minutes
    into v_timezone, v_booking_interval_minutes
    from public.workspaces w
   where w.id = p_workspace_id
     and w.status = 'active';

  with selected_services as (
    select s.*, requested.position
      from unnest(p_service_ids) with ordinality
        as requested(service_id, position)
      join public.services s
        on s.id = requested.service_id
       and s.workspace_id = p_workspace_id
       and s.is_active
       and s.archived_at is null
  )
  select count(*)::integer,
         coalesce(sum(s.duration_minutes), 0)::integer,
         (array_agg(s.buffer_before_minutes order by s.position))[1],
         (array_agg(s.buffer_after_minutes order by s.position))[
           cardinality(p_service_ids)
         ],
         count(distinct s.currency)::integer,
         min(s.booking_interval_minutes)::integer
    into v_service_count, v_duration, v_buffer_before,
         v_buffer_after, v_currency_count, v_service_interval_minutes
    from selected_services s;

  if p_booking_interval_override is not null
     and (p_booking_interval_override < 5
       or p_booking_interval_override > 420
       or p_booking_interval_override % 5 <> 0) then
    return;
  end if;

  if v_timezone is null
     or v_service_count <> cardinality(p_service_ids)
     or v_currency_count <> 1
     or v_duration < 1
     or v_duration > 1440 then
    return;
  end if;

  return query
  with active_exceptions as (
    select ae.kind, ae.starts_at, ae.ends_at
      from public.availability_exceptions ae
     where ae.workspace_id = p_workspace_id
       and ae.ends_at > (p_date::timestamp at time zone v_timezone)
       and ae.starts_at < ((p_date + 1)::timestamp at time zone v_timezone)
  ), date_override as (
    select o.override_kind, o.start_local_time, o.end_local_time
      from public.availability_date_overrides o
     where o.workspace_id = p_workspace_id
       and o.work_date = p_date
  ), availability_windows as (
    select
      (p_date + ar.start_local_time) at time zone v_timezone as window_start,
      (p_date + ar.end_local_time) at time zone v_timezone as window_end,
      ar.id as availability_rule_id
      from public.availability_rules ar
     where ar.workspace_id = p_workspace_id
       and ar.day_of_week = extract(isodow from p_date)::smallint
       and ar.is_active
       and p_date >= ar.valid_from
       and (ar.valid_until is null or p_date <= ar.valid_until)
       and not exists (
         select 1 from active_exceptions ae where ae.kind = 'modified'
       )
       and not exists (select 1 from date_override)
    union all
    select
      (p_date + d.start_local_time) at time zone v_timezone,
      (p_date + d.end_local_time) at time zone v_timezone,
      null::uuid
      from date_override d
     where d.override_kind = 'modified'
    union all
    select ae.starts_at, ae.ends_at, null::uuid
      from active_exceptions ae
     where ae.kind = 'modified'
       and not exists (select 1 from date_override)
    union all
    select ae.starts_at, ae.ends_at, null::uuid
      from active_exceptions ae
     where ae.kind = 'extra'
       and not exists (select 1 from date_override)
  ), candidate_slots as (
    select
      gs as occupied_start,
      gs + make_interval(mins => v_buffer_before) as service_start,
      gs + make_interval(mins => v_buffer_before + v_duration)
        as service_end,
      gs + make_interval(
        mins => v_buffer_before + v_duration + v_buffer_after
      ) as occupied_end,
      aw.availability_rule_id
      from availability_windows aw
      cross join lateral generate_series(
        aw.window_start,
        aw.window_end - make_interval(
          mins => v_buffer_before + v_duration + v_buffer_after
        ),
        make_interval(mins => coalesce(
          p_booking_interval_override,
          v_service_interval_minutes,
          v_booking_interval_minutes
        ))
      ) gs
  ), workspace_day_slots as (
    select cs.*
      from candidate_slots cs
     where (cs.occupied_start at time zone v_timezone)::date = p_date
       and (cs.occupied_end at time zone v_timezone)::date = p_date
  )
  select distinct cs.service_start, cs.service_end
    from workspace_day_slots cs
   where not exists (
     select 1 from public.availability_breaks ab
      where ab.availability_rule_id = cs.availability_rule_id
        and tstzrange(
          (p_date + ab.start_local_time) at time zone v_timezone,
          (p_date + ab.end_local_time) at time zone v_timezone,
          '[)'
        ) && tstzrange(cs.occupied_start, cs.occupied_end, '[)')
   )
     and not exists (
       select 1 from public.availability_exceptions ae
        where ae.workspace_id = p_workspace_id
          and ae.kind = 'blocked'
          and tstzrange(ae.starts_at, ae.ends_at, '[)')
            && tstzrange(cs.occupied_start, cs.occupied_end, '[)')
     )
     and not exists (
       select 1 from public.appointments a
        where a.workspace_id = p_workspace_id
          and a.status in ('pending', 'confirmed')
          and a.id is distinct from nullif(
            current_setting('app.reschedule_appointment_id', true), ''
          )::uuid
          and a.occupied_range
            && tstzrange(cs.occupied_start, cs.occupied_end, '[)')
     )
   order by cs.service_start;
end;
$function$

;

create or replace function public.create_master_booking_with_services(p_workspace_id uuid, p_service_ids uuid[], p_starts_at timestamp with time zone, p_idempotency_key text, p_customer_id uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_master_note text DEFAULT NULL::text, p_price_amounts numeric[] DEFAULT NULL::numeric[], p_discount_percent integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_first_service_id uuid;
  v_service_count integer;
  v_duration integer;
  v_currency char(3);
  v_currency_count integer;
  v_buffer_before integer;
  v_buffer_after integer;
  v_service_name text;
  v_timezone text;
  v_response jsonb;
  v_appointment public.appointments%rowtype;
  v_service_items jsonb;
  v_request_key text := nullif(trim(p_idempotency_key), '');
  v_line_prices numeric[];
  v_list_total numeric;
  v_final_total numeric;
  v_discount smallint;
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

  if v_request_key is null or length(v_request_key) > 100 then
    raise exception 'Idempotency key is required';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_workspace_id::text || ':' || v_request_key, 0)
  );

  select r.response into v_response
    from private.master_booking_requests r
   where r.workspace_id = p_workspace_id
     and r.idempotency_key = v_request_key
   for update;

  if v_response is not null then
    select * into v_appointment
      from public.appointments a
     where a.id = (v_response->>'id')::uuid
       and a.workspace_id = p_workspace_id;

    if v_appointment.id is null then
      return v_response;
    end if;

    select jsonb_agg(jsonb_build_object(
             'position', aps.position,
             'serviceId', aps.service_id,
             'serviceName', aps.service_name_snapshot,
             'durationMinutes', aps.duration_minutes_snapshot,
             'priceAmount', aps.price_amount_snapshot,
             'currency', aps.currency_snapshot
           ) order by aps.position)
      into v_service_items
      from public.appointment_services aps
     where aps.appointment_id = v_appointment.id;

    if (select array_agg(aps.service_id order by aps.position)
          from public.appointment_services aps
         where aps.appointment_id = v_appointment.id)
       is distinct from p_service_ids then
      raise exception 'Idempotency key was already used for another service selection';
    end if;

    return jsonb_build_object(
      'id', v_appointment.id,
      'startsAt', v_appointment.starts_at,
      'endsAt', v_appointment.ends_at,
      'serviceName', v_appointment.service_name_snapshot,
      'serviceItems', v_service_items,
      'durationMinutes', v_appointment.duration_minutes_snapshot,
      'priceAmount', v_appointment.price_amount_snapshot,
      'listPriceAmount', v_appointment.list_price_amount_snapshot,
      'discountPercent', v_appointment.discount_percent,
      'status', v_appointment.status,
      'source', v_appointment.source
    );
  end if;

  perform s.id
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id
     and s.workspace_id = p_workspace_id
     and s.is_active
     and s.archived_at is null
   for share of s;

  select (array_agg(s.id order by requested.position))[1], count(*)::integer,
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

  -- Never trust client totals: recompute from validated line prices.
  select p.line_prices, p.list_total, p.final_total, p.discount
    into v_line_prices, v_list_total, v_final_total, v_discount
    from private.price_master_booking_lines(
      p_workspace_id, p_service_ids, p_price_amounts, p_discount_percent
    ) p;

  select w.timezone into v_timezone
    from public.workspaces w where w.id = p_workspace_id;

  if not exists (
    select 1 from public.get_master_available_slots_for_services(
      p_workspace_id,
      p_service_ids,
      (p_starts_at at time zone v_timezone)::date
    ) slot where slot.starts_at = p_starts_at
  ) then
    raise exception 'Selected time is no longer available';
  end if;

  v_response := public.create_master_booking(
    p_workspace_id,
    v_first_service_id,
    p_starts_at,
    v_request_key,
    p_customer_id,
    p_name,
    p_email,
    p_phone,
    null,
    null,
    p_master_note
  );

  select * into v_appointment
    from public.appointments a
   where a.id = (v_response->>'id')::uuid
     and a.workspace_id = p_workspace_id
   for update;

  if v_appointment.id is null then
    raise exception 'Appointment was not created';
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

  select jsonb_agg(jsonb_build_object(
           'position', aps.position,
           'serviceId', aps.service_id,
           'serviceName', aps.service_name_snapshot,
           'durationMinutes', aps.duration_minutes_snapshot,
           'priceAmount', aps.price_amount_snapshot,
           'currency', aps.currency_snapshot
         ) order by aps.position)
    into v_service_items
    from public.appointment_services aps
   where aps.appointment_id = v_appointment.id;

  update public.appointments
     set service_id = v_first_service_id,
         service_name_snapshot = v_service_name,
         duration_minutes_snapshot = v_duration,
         price_amount_snapshot = v_final_total,
         list_price_amount_snapshot = v_list_total,
         discount_percent = v_discount,
         currency_snapshot = v_currency,
         buffer_before_minutes_snapshot = v_buffer_before,
         buffer_after_minutes_snapshot = v_buffer_after,
         ends_at = starts_at + make_interval(mins => v_duration)
   where id = v_appointment.id
   returning * into v_appointment;

  v_response := jsonb_build_object(
    'id', v_appointment.id,
    'startsAt', v_appointment.starts_at,
    'endsAt', v_appointment.ends_at,
    'serviceName', v_appointment.service_name_snapshot,
    'serviceItems', v_service_items,
    'durationMinutes', v_appointment.duration_minutes_snapshot,
    'priceAmount', v_appointment.price_amount_snapshot,
    'listPriceAmount', v_appointment.list_price_amount_snapshot,
    'discountPercent', v_appointment.discount_percent,
    'status', v_appointment.status,
    'source', v_appointment.source
  );

  update private.master_booking_requests
     set response = v_response
   where workspace_id = p_workspace_id
     and idempotency_key = v_request_key;

  return v_response;
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$function$

;
