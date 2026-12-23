-- The length of a procedure belongs to the visit, not only to the catalog
-- (owner feedback 23.12): a master can book or change a visit with a manicure
-- of one hour although the catalog says two. Every master function that takes
-- the services of a visit now also accepts their durations by position;
-- a null list or a null item means the catalog duration, so older app versions
-- keep working. A service may also last 0 minutes (an add-on or an extra that
-- takes no time), while a visit as a whole always lasts at least a minute.

alter table public.services
  drop constraint services_duration_minutes_check,
  drop constraint services_duration_range_check,
  add constraint services_duration_range_check
    check (duration_minutes between 0 and 1440);

alter table public.appointment_services
  drop constraint appointment_services_duration_minutes_snapshot_check,
  add constraint appointment_services_duration_minutes_snapshot_check
    check (duration_minutes_snapshot >= 0);

-- The durations of the requested services in line order: the given ones, or
-- the catalog duration where none is given.
create function private.resolve_line_durations(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_duration_minutes integer[]
)
returns integer[]
language plpgsql
stable
set search_path = ''
as $$
declare
  v_durations integer[];
begin
  if p_duration_minutes is not null
     and cardinality(p_duration_minutes) <> cardinality(p_service_ids) then
    raise exception 'Duration list must match the selected services';
  end if;
  if exists (
    select 1 from unnest(p_duration_minutes) as requested(minutes)
     where requested.minutes not between 0 and 1440
  ) then
    raise exception 'Duration must be between 0 and 1440 minutes';
  end if;

  select array_agg(
           coalesce(
             p_duration_minutes[requested.position::integer],
             s.duration_minutes
           )
           order by requested.position
         )
    into v_durations
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    left join public.services s
      on s.id = requested.service_id
     and s.workspace_id = p_workspace_id;
  return v_durations;
end;
$$;
revoke all on function private.resolve_line_durations(
  uuid, uuid[], integer[]
) from public, anon, authenticated;

-- A service of 0 minutes takes no time, so on its own it has no start times.
CREATE OR REPLACE FUNCTION private.calculate_available_slots(p_workspace_id uuid, p_service_id uuid, p_date date)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_timezone text;
  v_booking_interval_minutes integer;
  v_duration integer;
  v_buffer_before integer;
  v_buffer_after integer;
begin
  select w.timezone, w.booking_interval_minutes
    into v_timezone, v_booking_interval_minutes
    from public.workspaces w
   where w.id = p_workspace_id
     and w.status = 'active';

  select s.duration_minutes, s.buffer_before_minutes, s.buffer_after_minutes
    into v_duration, v_buffer_before, v_buffer_after
    from public.services s
   where s.id = p_service_id
     and s.workspace_id = p_workspace_id
     and s.is_active = true
     and s.archived_at is null;

  if v_timezone is null or coalesce(v_duration, 0) < 1 or p_date is null then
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
       and ar.is_active = true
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
        make_interval(mins => v_booking_interval_minutes)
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
          and a.occupied_range
            && tstzrange(cs.occupied_start, cs.occupied_end, '[)')
     )
   order by cs.service_start;
end;
$function$;

-- The same calculation with the length of the whole visit given by the caller.
create function private.calculate_available_slots_for_services(p_workspace_id uuid, p_service_ids uuid[], p_date date, p_booking_interval_override integer, p_duration_override integer)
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
         coalesce(p_duration_override, sum(s.duration_minutes), 0)::integer,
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
$function$;

revoke all on function private.calculate_available_slots_for_services(
  uuid, uuid[], date, integer, integer
) from public, anon, authenticated;

create or replace function private.calculate_available_slots_for_services(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_date date,
  p_booking_interval_override integer
)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select slots.starts_at, slots.ends_at
    from private.calculate_available_slots_for_services(
      p_workspace_id, p_service_ids, p_date, p_booking_interval_override, null
    ) slots;
$$;

-- p_duration_minutes is the length of the whole visit.
drop function public.get_master_available_slots_for_services(uuid, uuid[], date);
create function public.get_master_available_slots_for_services(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_date date,
  p_duration_minutes integer default null
)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  return query
  select slots.starts_at, slots.ends_at
    from private.calculate_available_slots_for_services(
      p_workspace_id, p_service_ids, p_date, 15, p_duration_minutes
    ) slots;
end;
$$;
revoke all on function public.get_master_available_slots_for_services(
  uuid, uuid[], date, integer
) from public, anon;
grant execute on function public.get_master_available_slots_for_services(
  uuid, uuid[], date, integer
) to authenticated;

drop function public.get_master_slot_options_for_services(uuid, uuid[], date);
create function public.get_master_slot_options_for_services(p_workspace_id uuid, p_service_ids uuid[], p_date date, p_duration_minutes integer default null)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone, on_booking_grid boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  return query
  with grid as materialized (
    select distinct online.starts_at
      from private.calculate_available_slots_for_services(
        p_workspace_id, p_service_ids, p_date, null, p_duration_minutes
      ) online
  )
  select slots.starts_at,
         slots.ends_at,
         grid.starts_at is not null
    from private.calculate_available_slots_for_services(
      p_workspace_id, p_service_ids, p_date, 15, p_duration_minutes
    ) slots
    left join grid on grid.starts_at = slots.starts_at
   order by slots.starts_at;
end;
$function$;

revoke all on function public.get_master_slot_options_for_services(
  uuid, uuid[], date, integer
) from public, anon;
grant execute on function public.get_master_slot_options_for_services(
  uuid, uuid[], date, integer
) to authenticated;

-- create_master_booking moves here unchanged, except that the time is checked
-- against the booked duration instead of the catalog one. A visit with several
-- services passes its total duration and last buffer, already checked, so the
-- first service alone no longer has to fit the time.
create function private.create_master_booking_core(p_workspace_id uuid, p_service_id uuid, p_starts_at timestamp with time zone, p_idempotency_key text, p_customer_id uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_duration_minutes integer DEFAULT NULL::integer, p_price_amount numeric DEFAULT NULL::numeric, p_master_note text DEFAULT NULL::text, p_buffer_after_minutes integer DEFAULT NULL::integer, p_slot_checked boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_service public.services%rowtype;
  v_customer public.customers%rowtype;
  v_appointment public.appointments%rowtype;
  v_existing_response jsonb;
  v_request_key text := nullif(trim(p_idempotency_key), '');
  v_email text := nullif(lower(trim(p_email)), '');
  v_phone text := nullif(trim(p_phone), '');
  v_duration integer;
  v_price numeric;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  if v_request_key is null or length(v_request_key) > 100 then
    raise exception 'Idempotency key is required';
  end if;

  if p_starts_at is null then
    raise exception 'Appointment start is required';
  end if;

  if length(coalesce(p_name, '')) > 200
    or length(coalesce(p_email, '')) > 320
    or length(coalesce(p_phone, '')) > 50
    or length(coalesce(p_master_note, '')) > 1000 then
    raise exception 'Booking input is too long';
  end if;

  select *
    into v_service
    from public.services s
   where s.id = p_service_id
     and s.workspace_id = p_workspace_id
     and s.is_active = true
     and s.archived_at is null;

  if v_service.id is null then
    raise exception 'Service is not available';
  end if;

  v_duration := coalesce(p_duration_minutes, v_service.duration_minutes);
  v_price := coalesce(p_price_amount, v_service.price_amount);

  if v_duration < 1 or v_duration > 1440 then
    raise exception 'Duration must be between 1 and 1440 minutes';
  end if;

  if v_price < 0 then
    raise exception 'Price cannot be negative';
  end if;

  insert into private.master_booking_requests (workspace_id, idempotency_key)
  values (p_workspace_id, v_request_key)
  on conflict (workspace_id, idempotency_key) do nothing;

  select r.response
    into v_existing_response
    from private.master_booking_requests r
   where r.workspace_id = p_workspace_id
     and r.idempotency_key = v_request_key
   for update;

  if v_existing_response is not null then
    return v_existing_response;
  end if;

  if not p_slot_checked and not exists (
    select 1
      from private.calculate_available_slots_for_services(
        p_workspace_id,
        array[p_service_id],
        (p_starts_at at time zone (select w.timezone from public.workspaces w where w.id = p_workspace_id))::date,
        15,
        v_duration
      ) slot
     where slot.starts_at = p_starts_at
  ) then
    raise exception 'Selected time is no longer available';
  end if;

  if p_customer_id is not null then
    select *
      into v_customer
      from public.customers c
     where c.id = p_customer_id
       and c.workspace_id = p_workspace_id;

    if v_customer.id is null then
      raise exception 'Customer is not available';
    end if;
  else
    if nullif(trim(coalesce(p_name, '')), '') is null then
      raise exception 'Customer name is required';
    end if;

    if v_email is not null or v_phone is not null then
      perform pg_advisory_xact_lock(
        hashtextextended(
          p_workspace_id::text || ':' || coalesce(v_email, v_phone),
          0
        )
      );
    end if;

    select *
      into v_customer
      from public.customers c
     where c.workspace_id = p_workspace_id
       and (
         (v_email is not null and c.normalized_email = v_email)
         or (v_phone is not null and c.normalized_phone = v_phone)
       )
     order by c.created_at, c.id
     limit 1
     for update;

    if v_customer.id is null then
      insert into public.customers (
        workspace_id, name, email, phone, normalized_email, normalized_phone
      )
      values (
        p_workspace_id,
        trim(p_name),
        v_email,
        v_phone,
        v_email,
        v_phone
      )
      returning * into v_customer;
    else
      -- Reuse the stored profile name; a contact match must not rename history.
      update public.customers
         set email = coalesce(v_email, email),
             phone = coalesce(v_phone, phone),
             normalized_email = coalesce(v_email, normalized_email),
             normalized_phone = coalesce(v_phone, normalized_phone)
       where id = v_customer.id;
    end if;
  end if;

  insert into public.appointments (
    workspace_id,
    customer_id,
    service_id,
    service_name_snapshot,
    duration_minutes_snapshot,
    price_amount_snapshot,
    currency_snapshot,
    buffer_before_minutes_snapshot,
    buffer_after_minutes_snapshot,
    starts_at,
    ends_at,
    status,
    source,
    master_note,
    confirmed_at
  )
  values (
    p_workspace_id,
    v_customer.id,
    v_service.id,
    v_service.name,
    v_duration,
    v_price,
    v_service.currency,
    v_service.buffer_before_minutes,
    coalesce(p_buffer_after_minutes, v_service.buffer_after_minutes),
    p_starts_at,
    p_starts_at + make_interval(mins => v_duration),
    'confirmed',
    'master_created',
    nullif(trim(p_master_note), ''),
    now()
  )
  returning * into v_appointment;

  insert into public.appointment_events (
    appointment_id, to_status, event_type
  )
  values (v_appointment.id, 'confirmed', 'created');

  v_existing_response := jsonb_build_object(
    'id', v_appointment.id,
    'startsAt', v_appointment.starts_at,
    'endsAt', v_appointment.ends_at,
    'serviceName', v_appointment.service_name_snapshot,
    'status', v_appointment.status,
    'source', v_appointment.source
  );

  update private.master_booking_requests
     set response = v_existing_response
   where workspace_id = p_workspace_id
     and idempotency_key = v_request_key;

  return v_existing_response;
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$function$;

revoke all on function private.create_master_booking_core(
  uuid, uuid, timestamptz, text, uuid, text, text, text, integer, numeric, text,
  integer, boolean
) from public, anon, authenticated;

create or replace function public.create_master_booking(
  p_workspace_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_idempotency_key text,
  p_customer_id uuid default null,
  p_name text default null,
  p_email text default null,
  p_phone text default null,
  p_duration_minutes integer default null,
  p_price_amount numeric default null,
  p_master_note text default null
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.create_master_booking_core(
    p_workspace_id, p_service_id, p_starts_at, p_idempotency_key,
    p_customer_id, p_name, p_email, p_phone, p_duration_minutes,
    p_price_amount, p_master_note
  );
$$;

drop function public.create_master_booking_with_services(
  uuid, uuid[], timestamptz, text, uuid, text, text, text, text,
  numeric[], integer
);
create function public.create_master_booking_with_services(p_workspace_id uuid, p_service_ids uuid[], p_starts_at timestamp with time zone, p_idempotency_key text, p_customer_id uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_master_note text DEFAULT NULL::text, p_price_amounts numeric[] DEFAULT NULL::numeric[], p_discount_percent integer DEFAULT NULL::integer, p_duration_minutes integer[] DEFAULT NULL::integer[])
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
  v_line_durations integer[];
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
         (array_agg(s.currency order by requested.position))[1],
         count(distinct s.currency)::integer,
         (array_agg(s.buffer_before_minutes order by requested.position))[1],
         (array_agg(s.buffer_after_minutes order by requested.position))[
           cardinality(p_service_ids)
         ],
         string_agg(s.name, ' + ' order by requested.position)
    into v_first_service_id, v_service_count,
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
     or v_currency_count <> 1 then
    raise exception 'One or more selected services are unavailable';
  end if;

  v_line_durations := private.resolve_line_durations(
    p_workspace_id, p_service_ids, p_duration_minutes
  );
  select sum(line.minutes)::integer into v_duration
    from unnest(v_line_durations) as line(minutes);
  if v_duration not between 1 and 1440 then
    raise exception 'Visit duration must be between 1 and 1440 minutes';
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
      (p_starts_at at time zone v_timezone)::date,
      v_duration
    ) slot where slot.starts_at = p_starts_at
  ) then
    raise exception 'Selected time is no longer available';
  end if;

  v_response := private.create_master_booking_core(
    p_workspace_id,
    v_first_service_id,
    p_starts_at,
    v_request_key,
    p_customer_id,
    p_name,
    p_email,
    p_phone,
    v_duration,
    null,
    p_master_note,
    v_buffer_after,
    true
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
    v_line_durations[requested.position], v_line_prices[requested.position], s.currency,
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
$function$;

revoke all on function public.create_master_booking_with_services(
  uuid, uuid[], timestamptz, text, uuid, text, text, text, text,
  numeric[], integer, integer[]
) from public, anon;
grant execute on function public.create_master_booking_with_services(
  uuid, uuid[], timestamptz, text, uuid, text, text, text, text,
  numeric[], integer, integer[]
) to authenticated;

-- p_duration_minutes is the length of the whole visit.
drop function public.preview_master_recurring_bookings(
  uuid, uuid[], timestamptz, integer, integer
);
create function public.preview_master_recurring_bookings(p_workspace_id uuid, p_service_ids uuid[], p_starts_at timestamp with time zone, p_interval_weeks integer, p_occurrence_count integer, p_duration_minutes integer default null)
 RETURNS TABLE(starts_at timestamp with time zone, local_date date, available boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_timezone text;
  v_index integer;
  v_starts_at timestamptz;
  v_date date;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_interval_weeks not in (1, 2)
     or p_occurrence_count not between 2 and 24
     or p_service_ids is null
     or cardinality(p_service_ids) < 1 then
    raise exception 'Invalid recurring booking settings';
  end if;
  select workspace.timezone into v_timezone
    from public.workspaces workspace where workspace.id = p_workspace_id;

  for v_index in 0..(p_occurrence_count - 1) loop
    v_starts_at := ((p_starts_at at time zone v_timezone)
      + make_interval(days => v_index * p_interval_weeks * 7))
      at time zone v_timezone;
    v_date := (v_starts_at at time zone v_timezone)::date;
    return query
      select v_starts_at,
             v_date,
             exists (
               select 1 from public.get_master_available_slots_for_services(
                 p_workspace_id, p_service_ids, v_date, p_duration_minutes
               ) slot where slot.starts_at = v_starts_at
             );
  end loop;
end;
$function$;

revoke all on function public.preview_master_recurring_bookings(
  uuid, uuid[], timestamptz, integer, integer, integer
) from public, anon;
grant execute on function public.preview_master_recurring_bookings(
  uuid, uuid[], timestamptz, integer, integer, integer
) to authenticated;

drop function public.create_master_recurring_bookings(
  uuid, uuid[], timestamptz, text, integer, integer, date[], uuid, text,
  text, text, text, numeric[], integer
);
create function public.create_master_recurring_bookings(p_workspace_id uuid, p_service_ids uuid[], p_starts_at timestamp with time zone, p_idempotency_key text, p_interval_weeks integer, p_occurrence_count integer, p_excluded_dates date[] DEFAULT '{}'::date[], p_customer_id uuid DEFAULT NULL::uuid, p_name text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_master_note text DEFAULT NULL::text, p_price_amounts numeric[] DEFAULT NULL::numeric[], p_discount_percent integer DEFAULT NULL::integer, p_duration_minutes integer[] DEFAULT NULL::integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_existing jsonb;
  v_response jsonb;
  v_appointments jsonb := '[]'::jsonb;
  v_series_id uuid := gen_random_uuid();
  v_customer_id uuid := p_customer_id;
  v_appointment_id uuid;
  v_index integer;
  v_key text;
  v_timezone text;
  v_local_date date;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_interval_weeks not in (1, 2)
     or p_occurrence_count not between 2 and 24
     or p_idempotency_key is null
     or length(p_idempotency_key) > 80 then
    raise exception 'Invalid recurring booking settings';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_workspace_id::text || ':series:' || p_idempotency_key, 0)
  );
  select request.response into v_existing
    from private.master_recurring_booking_requests request
   where request.workspace_id = p_workspace_id
     and request.idempotency_key = p_idempotency_key;
  if v_existing is not null then return v_existing; end if;

  select workspace.timezone into v_timezone
    from public.workspaces workspace
   where workspace.id = p_workspace_id;

  insert into public.appointment_series (
    id, workspace_id, customer_id, interval_weeks, occurrence_count
  ) values (
    v_series_id, p_workspace_id, v_customer_id,
    p_interval_weeks, p_occurrence_count
  );

  for v_index in 0..(p_occurrence_count - 1) loop
    v_key := p_idempotency_key || '-' || v_index::text;
    v_local_date := (((p_starts_at at time zone v_timezone)
      + make_interval(days => v_index * p_interval_weeks * 7))::date);
    if not (v_local_date = any(coalesce(p_excluded_dates, '{}'::date[]))) then
      v_response := public.create_master_booking_with_services(
        p_workspace_id,
        p_service_ids,
        ((p_starts_at at time zone v_timezone)
          + make_interval(days => v_index * p_interval_weeks * 7))
          at time zone v_timezone,
        v_key,
        v_customer_id,
        case when v_customer_id is null then p_name else null end,
        case when v_customer_id is null then p_email else null end,
        case when v_customer_id is null then p_phone else null end,
        p_master_note,
        p_price_amounts,
        p_discount_percent,
        p_duration_minutes
      );
      v_appointment_id := (v_response ->> 'id')::uuid;
      select appointment.customer_id into v_customer_id
        from public.appointments appointment
       where appointment.id = v_appointment_id
         and appointment.workspace_id = p_workspace_id;
      update public.appointments
         set appointment_series_id = v_series_id
       where id = v_appointment_id
         and workspace_id = p_workspace_id;
      v_appointments := v_appointments || jsonb_build_array(v_response);
    end if;
  end loop;

  if jsonb_array_length(v_appointments) = 0 then
    raise exception 'At least one recurring appointment must remain';
  end if;

  update public.appointment_series
     set customer_id = v_customer_id
   where id = v_series_id;
  v_response := jsonb_build_object(
    'seriesId', v_series_id,
    'appointments', v_appointments
  );
  insert into private.master_recurring_booking_requests (
    workspace_id, idempotency_key, response
  ) values (p_workspace_id, p_idempotency_key, v_response);
  return v_response;
end;
$function$;

revoke all on function public.create_master_recurring_bookings(
  uuid, uuid[], timestamptz, text, integer, integer, date[], uuid, text,
  text, text, text, numeric[], integer, integer[]
) from public, anon;
grant execute on function public.create_master_recurring_bookings(
  uuid, uuid[], timestamptz, text, integer, integer, date[], uuid, text,
  text, text, text, numeric[], integer, integer[]
) to authenticated;

drop function public.update_master_appointment_services(
  uuid, uuid, uuid[], numeric[], boolean
);
create function public.update_master_appointment_services(p_workspace_id uuid, p_appointment_id uuid, p_service_ids uuid[], p_price_amounts numeric[] DEFAULT NULL::numeric[], p_allow_overlap boolean DEFAULT false, p_duration_minutes integer[] DEFAULT NULL::integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  v_line_durations integer[];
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
         (array_agg(s.currency order by requested.position))[1],
         count(distinct s.currency)::integer,
         (array_agg(s.buffer_before_minutes order by requested.position))[1],
         (array_agg(s.buffer_after_minutes order by requested.position))[
           cardinality(p_service_ids)
         ],
         string_agg(s.name, ' + ' order by requested.position)
    into v_first_service_id, v_service_count,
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
     or v_currency_count <> 1 then
    raise exception 'One or more selected services are unavailable';
  end if;

  v_line_durations := private.resolve_line_durations(
    p_workspace_id, p_service_ids, p_duration_minutes
  );
  select sum(line.minutes)::integer into v_duration
    from unnest(v_line_durations) as line(minutes);
  if v_duration not between 1 and 1440 then
    raise exception 'Visit duration must be between 1 and 1440 minutes';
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
    v_line_durations[requested.position], v_line_prices[requested.position], s.currency,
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
$function$;

revoke all on function public.update_master_appointment_services(
  uuid, uuid, uuid[], numeric[], boolean, integer[]
) from public, anon;
grant execute on function public.update_master_appointment_services(
  uuid, uuid, uuid[], numeric[], boolean, integer[]
) to authenticated;

-- Writes the durations of a visit's lines in line order and returns their
-- sum. The caller has locked the visit and updates its end.
create function private.set_appointment_line_durations(
  p_appointment_id uuid,
  p_duration_minutes integer[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
begin
  if p_duration_minutes is null
     or cardinality(p_duration_minutes) <> (
       select count(*) from public.appointment_services aps
        where aps.appointment_id = p_appointment_id
     ) then
    raise exception 'Duration list must match the services of the visit';
  end if;
  if exists (
    select 1 from unnest(p_duration_minutes) as requested(minutes)
     where requested.minutes is null
        or requested.minutes not between 0 and 1440
  ) then
    raise exception 'Duration must be between 0 and 1440 minutes';
  end if;
  select sum(requested.minutes)::integer into v_total
    from unnest(p_duration_minutes) as requested(minutes);
  if v_total not between 1 and 1440 then
    raise exception 'Visit duration must be between 1 and 1440 minutes';
  end if;

  with numbered as (
    select aps.position,
           p_duration_minutes[
             (row_number() over (order by aps.position))::integer
           ] as minutes
      from public.appointment_services aps
     where aps.appointment_id = p_appointment_id
  )
  update public.appointment_services aps
     set duration_minutes_snapshot = numbered.minutes
    from numbered
   where aps.appointment_id = p_appointment_id
     and aps.position = numbered.position;
  return v_total;
end;
$$;

revoke all on function private.set_appointment_line_durations(uuid, integer[])
  from public, anon, authenticated;

-- Changes only how long the services of an existing visit take; the start,
-- services, prices and payment stay. Works for a completed visit and for a
-- service that has left the catalog. A longer upcoming visit that runs into
-- another booking or out of the schedule needs the master's confirmation
-- (p_allow_overlap), as for a move.
create function public.set_master_appointment_durations(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_duration_minutes integer[],
  p_allow_overlap boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_duration integer;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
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

  v_duration := private.set_appointment_line_durations(
    v_appointment.id, p_duration_minutes
  );

  -- A visit that already overlaps by the master's choice may get shorter
  -- without asking again.
  if v_appointment.status in ('pending', 'confirmed')
     and v_duration > v_appointment.duration_minutes_snapshot
     and not coalesce(p_allow_overlap, false)
     and exists (
       select 1 from public.appointments other
        where other.workspace_id = p_workspace_id
          and other.id <> v_appointment.id
          and other.status in ('pending', 'confirmed')
          and other.occupied_range && tstzrange(
            v_appointment.ends_at,
            v_appointment.starts_at + make_interval(
              mins => v_duration + v_appointment.buffer_after_minutes_snapshot
            ),
            '[)'
          )
     ) then
    raise exception 'Selected time is no longer available';
  end if;

  begin
    update public.appointments
       set duration_minutes_snapshot = v_duration,
           ends_at = starts_at + make_interval(mins => v_duration),
           overlap_allowed = overlap_allowed or (
             status in ('pending', 'confirmed')
             and coalesce(p_allow_overlap, false)
           )
     where id = v_appointment.id
    returning * into v_appointment;
  exception
    when exclusion_violation then
      raise exception 'Selected time is no longer available';
    when raise_exception then
      if sqlerrm like 'Selected time%' then
        raise exception 'Selected time is no longer available';
      end if;
      raise;
  end;

  return jsonb_build_object(
    'id', v_appointment.id,
    'startsAt', v_appointment.starts_at,
    'endsAt', v_appointment.ends_at,
    'durationMinutes', v_appointment.duration_minutes_snapshot,
    'overlapAllowed', v_appointment.overlap_allowed
  );
end;
$$;

revoke all on function public.set_master_appointment_durations(
  uuid, uuid, integer[], boolean
) from public, anon;
grant execute on function public.set_master_appointment_durations(
  uuid, uuid, integer[], boolean
) to authenticated;

-- A move looks for free time of the booked length, or of the length the
-- master is about to give the visit.
drop function public.get_master_reschedule_slot_options(uuid, uuid, date);
create function public.get_master_reschedule_slot_options(p_workspace_id uuid, p_appointment_id uuid, p_date date, p_duration_minutes integer default null)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone, on_booking_grid boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_appointment public.appointments%rowtype;
  v_service_ids uuid[];
  v_duration integer;
begin
  v_appointment := private.lock_reschedulable_appointment(
    p_workspace_id, p_appointment_id
  );
  perform set_config('app.reschedule_appointment_id', v_appointment.id::text, true);
  v_service_ids := private.appointment_service_ids(v_appointment.id);
  v_duration := coalesce(
    p_duration_minutes, v_appointment.duration_minutes_snapshot
  );

  return query
  with grid as materialized (
    select distinct online.starts_at
      from private.calculate_available_slots_for_services(
        p_workspace_id, v_service_ids, p_date, null, v_duration
      ) online
  )
  select slots.starts_at,
         slots.ends_at,
         grid.starts_at is not null
    from private.calculate_available_slots_for_services(
      p_workspace_id, v_service_ids, p_date, 15, v_duration
    ) slots
    left join grid on grid.starts_at = slots.starts_at
   order by slots.starts_at;
end;
$function$;

revoke all on function public.get_master_reschedule_slot_options(
  uuid, uuid, date, integer
) from public, anon;
grant execute on function public.get_master_reschedule_slot_options(
  uuid, uuid, date, integer
) to authenticated;

CREATE OR REPLACE FUNCTION public.get_master_reschedule_slots(p_workspace_id uuid, p_appointment_id uuid, p_date date)
 RETURNS TABLE(starts_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_appointment public.appointments%rowtype;
begin
  v_appointment := private.lock_reschedulable_appointment(
    p_workspace_id, p_appointment_id
  );
  perform set_config('app.reschedule_appointment_id', v_appointment.id::text, true);

  return query
  select slots.starts_at, slots.ends_at
    from private.calculate_available_slots_for_services(
      p_workspace_id,
      private.appointment_service_ids(v_appointment.id),
      p_date,
      15,
      v_appointment.duration_minutes_snapshot
    ) slots;
end;
$function$;

drop function public.reschedule_master_appointment(
  uuid,uuid,timestamp with time zone,boolean,boolean
);
create function public.reschedule_master_appointment(p_workspace_id uuid, p_appointment_id uuid, p_starts_at timestamp with time zone, p_allow_overlap boolean DEFAULT false, p_cancel_payment boolean DEFAULT false, p_duration_minutes integer[] DEFAULT NULL::integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_appointment public.appointments%rowtype;
  v_previous_status public.appointment_status;
  v_timezone text;
  v_duration interval;
  v_minutes integer;
  v_is_free boolean;
  v_reopens boolean;
begin
  v_appointment := private.lock_reschedulable_appointment(
    p_workspace_id, p_appointment_id
  );
  v_previous_status := v_appointment.status;
  if p_duration_minutes is not null then
    v_minutes := private.set_appointment_line_durations(
      v_appointment.id, p_duration_minutes
    );
  else
    v_minutes := v_appointment.duration_minutes_snapshot;
  end if;
  v_duration := make_interval(mins => v_minutes);

  if p_starts_at is null then
    raise exception 'Selected time is required';
  end if;

  if p_starts_at is distinct from v_appointment.starts_at
     or v_minutes <> v_appointment.duration_minutes_snapshot then
    -- A closed visit moved ahead of now has not happened yet.
    v_reopens := v_appointment.status in ('completed', 'no_show')
      and p_starts_at > now();
    if v_reopens and v_appointment.paid_amount > 0
       and not coalesce(p_cancel_payment, false) then
      raise exception 'Moving a paid visit to the future cancels its payment';
    end if;

    select w.timezone into v_timezone
      from public.workspaces w
     where w.id = p_workspace_id;
    perform set_config('app.reschedule_appointment_id', v_appointment.id::text, true);
    v_is_free := exists (
      select 1
        from private.calculate_available_slots_for_services(
          p_workspace_id,
          private.appointment_service_ids(v_appointment.id),
          (p_starts_at at time zone v_timezone)::date,
          15,
          v_minutes
        ) slots
       where slots.starts_at = p_starts_at
    );
    if not v_is_free and not coalesce(p_allow_overlap, false) then
      raise exception 'Selected time is no longer available';
    end if;

    if v_reopens and v_appointment.paid_amount > 0 then
      perform private.void_appointment_payments(v_appointment.id);
      -- A discount given as an amount on a visit paid in full came from that
      -- payment, as in unsettle_master_appointment_payment.
      if v_appointment.discount_percent is null
         and v_appointment.list_price_amount_snapshot
           > v_appointment.price_amount_snapshot
         and v_appointment.paid_amount = v_appointment.price_amount_snapshot then
        perform public.set_master_appointment_discount(
          v_appointment.workspace_id, v_appointment.id
        );
      end if;
    end if;

    -- Keep the booked duration snapshot even if the catalog changed later.
    update public.appointments
       set starts_at = p_starts_at,
           ends_at = p_starts_at + v_duration,
           duration_minutes_snapshot = v_minutes,
           overlap_allowed = not v_is_free,
           status = case when v_reopens then 'confirmed' else status end,
           completed_at = case when v_reopens then null else completed_at end
     where id = v_appointment.id
    returning * into v_appointment;

    insert into public.appointment_events (
      appointment_id, from_status, to_status, event_type, created_by
    )
    values (
      v_appointment.id, v_previous_status, v_appointment.status,
      'rescheduled', auth.uid()
    );
  end if;

  return jsonb_build_object(
    'id', v_appointment.id,
    'startsAt', v_appointment.starts_at,
    'endsAt', v_appointment.ends_at,
    'status', v_appointment.status,
    'overlapAllowed', v_appointment.overlap_allowed
  );
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$function$;

revoke all on function public.reschedule_master_appointment(
  uuid,uuid,timestamp with time zone,boolean,boolean, integer[]
) from public, anon;
grant execute on function public.reschedule_master_appointment(
  uuid,uuid,timestamp with time zone,boolean,boolean, integer[]
) to authenticated;

-- Online booking of an add-on without its own time together with a service:
-- the request is created from the first service that takes time.
CREATE OR REPLACE FUNCTION public.create_public_booking_with_services(p_slug text, p_service_ids uuid[], p_name text, p_email text, p_phone text, p_starts_at timestamp with time zone, p_customer_note text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text, p_locale text DEFAULT 'cz'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  v_workspace_id uuid;
  v_timezone text;
  v_first_service_id uuid;
  v_timed_service_id uuid;
  v_service_count integer;
  v_duration integer;
  v_price numeric(10, 2);
  v_currency char(3);
  v_currency_count integer;
  v_buffer_before integer;
  v_buffer_after integer;
  v_service_name text;
  v_response jsonb;
  v_existing_response jsonb;
  v_appointment public.appointments%rowtype;
  v_service_items jsonb;
  v_request_key text := nullif(trim(p_idempotency_key), '');
begin
  select bl.workspace_id, w.timezone
    into v_workspace_id, v_timezone
    from public.booking_links bl
    join public.workspaces w on w.id = bl.workspace_id
   where bl.slug = lower(trim(p_slug))
     and bl.is_active
     and w.status = 'active';

  if v_workspace_id is null then
    raise exception 'Booking link is not available';
  end if;
  if v_request_key is null or length(v_request_key) > 100 then
    raise exception 'Idempotency key is required';
  end if;
  if p_service_ids is null
     or cardinality(p_service_ids) < 1
     or cardinality(p_service_ids) > 20
     or cardinality(p_service_ids) <> cardinality(array(
       select distinct requested.service_id
         from unnest(p_service_ids) as requested(service_id)
     )) then
    raise exception 'Select between 1 and 20 different services';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(v_workspace_id::text || ':' || v_request_key, 0)
  );

  select r.response into v_existing_response
    from public.public_booking_requests r
   where r.workspace_id = v_workspace_id
     and r.idempotency_key = v_request_key
   for update;

  if v_existing_response is not null then
    select * into v_appointment
      from public.appointments a
     where a.id = (v_existing_response->>'id')::uuid
       and a.workspace_id = v_workspace_id;
    if v_appointment.id is null then
      return v_existing_response;
    end if;
    if (select array_agg(aps.service_id order by aps.position)
          from public.appointment_services aps
         where aps.appointment_id = v_appointment.id)
       is distinct from p_service_ids then
      raise exception 'Idempotency key was already used for another service selection';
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
    return jsonb_build_object(
      'id', v_appointment.id,
      'startsAt', v_appointment.starts_at,
      'endsAt', v_appointment.ends_at,
      'serviceName', v_appointment.service_name_snapshot,
      'serviceItems', v_service_items,
      'durationMinutes', v_appointment.duration_minutes_snapshot,
      'priceAmount', v_appointment.price_amount_snapshot,
      'status', v_appointment.status
    );
  end if;

  perform s.id
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id
     and s.workspace_id = v_workspace_id
     and s.is_active
     and s.archived_at is null
   for share of s;

  select (array_agg(s.id order by requested.position))[1],
         (array_agg(s.id order by requested.position)
           filter (where s.duration_minutes > 0))[1],
         count(*)::integer,
         sum(s.duration_minutes)::integer,
         sum(s.price_amount)::numeric(10, 2),
         (array_agg(s.currency order by requested.position))[1],
         count(distinct s.currency)::integer,
         (array_agg(s.buffer_before_minutes order by requested.position))[1],
         (array_agg(s.buffer_after_minutes order by requested.position))[
           cardinality(p_service_ids)
         ],
         string_agg(s.name, ' + ' order by requested.position)
    into v_first_service_id, v_timed_service_id, v_service_count, v_duration, v_price,
         v_currency, v_currency_count, v_buffer_before,
         v_buffer_after, v_service_name
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id
     and s.workspace_id = v_workspace_id
     and s.is_active
     and s.archived_at is null;

  if v_service_count <> cardinality(p_service_ids)
     or v_currency_count <> 1
     or v_duration not between 1 and 1440 then
    raise exception 'One or more selected services are unavailable';
  end if;

  if not exists (
    select 1 from public.get_public_available_slots_for_services(
      p_slug,
      p_service_ids,
      (p_starts_at at time zone v_timezone)::date
    ) slot where slot.starts_at = p_starts_at
  ) then
    raise exception 'Selected time is no longer available';
  end if;

  v_response := public.create_public_booking(
    p_slug,
    v_timed_service_id,
    p_name,
    p_email,
    p_phone,
    p_starts_at,
    p_customer_note,
    v_request_key,
    p_locale
  );

  select * into v_appointment
    from public.appointments a
   where a.id = (v_response->>'id')::uuid
     and a.workspace_id = v_workspace_id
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
    v_appointment.id, v_workspace_id, requested.position, s.id, s.name,
    s.duration_minutes, s.price_amount, s.currency,
    s.buffer_before_minutes, s.buffer_after_minutes
    from unnest(p_service_ids) with ordinality
      as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id
     and s.workspace_id = v_workspace_id;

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
         price_amount_snapshot = v_price,
         currency_snapshot = v_currency,
         buffer_before_minutes_snapshot = v_buffer_before,
         buffer_after_minutes_snapshot = v_buffer_after,
         ends_at = starts_at + make_interval(mins => v_duration)
   where id = v_appointment.id
   returning * into v_appointment;

  update public.booking_decision_email_outbox
     set service_name = v_service_name
   where appointment_id = v_appointment.id;

  v_response := jsonb_build_object(
    'id', v_appointment.id,
    'startsAt', v_appointment.starts_at,
    'endsAt', v_appointment.ends_at,
    'serviceName', v_appointment.service_name_snapshot,
    'serviceItems', v_service_items,
    'durationMinutes', v_appointment.duration_minutes_snapshot,
    'priceAmount', v_appointment.price_amount_snapshot,
    'status', v_appointment.status
  );

  update public.public_booking_requests
     set response = v_response
   where workspace_id = v_workspace_id
     and idempotency_key = v_request_key;

  return v_response;
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$function$;

notify pgrst, 'reload schema';
