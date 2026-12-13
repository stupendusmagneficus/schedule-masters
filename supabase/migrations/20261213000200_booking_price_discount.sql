-- Master-created bookings can carry a custom price per service line and a
-- booking-level discount. appointments.price_amount_snapshot stays the FINAL
-- amount (finance reports, history and expected totals keep using it);
-- list_price_amount_snapshot keeps the pre-discount total for display.
-- appointment_services.price_amount_snapshot is the per-line price before the
-- discount. The public booking path is unchanged (catalog price, no discount).
alter table public.appointments
  add column discount_percent smallint
    check (discount_percent is null or discount_percent between 1 and 100),
  add column list_price_amount_snapshot numeric(10, 2)
    check (list_price_amount_snapshot is null or list_price_amount_snapshot >= 0);

alter table public.customers
  add column regular_discount_percent smallint
    check (regular_discount_percent is null or regular_discount_percent between 1 and 100);

-- ---------------------------------------------------------------------------
-- Customer picker / directory / profile expose the regular discount.
-- ---------------------------------------------------------------------------
drop function public.list_master_customers(uuid, text);
create function public.list_master_customers(p_workspace_id uuid, p_search text default null)
returns table (id uuid, name text, email text, phone text, regular_discount_percent smallint)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  return query
  select distinct on (coalesce(nullif(c.normalized_email, ''), nullif(c.normalized_phone, ''), c.id::text))
         c.id, c.name, c.email, c.phone, c.regular_discount_percent
    from public.customers c
   where c.workspace_id = p_workspace_id and c.anonymized_at is null
     and private.customer_matches_search(c.name, c.email, c.phone, p_search)
   order by coalesce(nullif(c.normalized_email, ''), nullif(c.normalized_phone, ''), c.id::text), c.created_at, c.id;
end;
$$;
revoke all on function public.list_master_customers(uuid, text) from public, anon;
grant execute on function public.list_master_customers(uuid, text) to authenticated;

drop function public.list_master_customer_directory(uuid, text);
create function public.list_master_customer_directory(
  p_workspace_id uuid,
  p_search text default null
)
returns table (
  id uuid,
  name text,
  email text,
  phone text,
  notes text,
  completed_visits bigint,
  last_completed_visit_at timestamptz,
  regular_discount_percent smallint
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  return query
  select c.id,
         c.name,
         c.email,
         c.phone,
         c.notes,
         count(a.id) filter (where a.status = 'completed') as completed_visits,
         max(a.starts_at) filter (where a.status = 'completed') as last_completed_visit_at,
         c.regular_discount_percent
    from public.customers c
    left join public.appointments a
      on a.customer_id = c.id
     and a.workspace_id = c.workspace_id
     and a.starts_at <= now()
   where c.workspace_id = p_workspace_id
     and c.anonymized_at is null
     and private.customer_matches_search(c.name, c.email, c.phone, p_search)
   group by c.id
   order by lower(c.name), c.created_at, c.id;
end;
$$;
revoke all on function public.list_master_customer_directory(uuid, text)
  from public, anon;
grant execute on function public.list_master_customer_directory(uuid, text)
  to authenticated;

drop function public.get_master_customer_profile(uuid, uuid);
create function public.get_master_customer_profile(p_workspace_id uuid, p_customer_id uuid)
returns table (id uuid, name text, email text, phone text, notes text, completed_visits bigint, last_completed_visit_at timestamptz, regular_discount_percent smallint)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  return query
  select c.id, c.name, c.email, c.phone, c.notes,
         count(a.id) filter (where a.status = 'completed'),
         max(a.starts_at) filter (where a.status = 'completed'),
         c.regular_discount_percent
    from public.customers c
    left join public.appointments a on a.customer_id = c.id and a.workspace_id = c.workspace_id and a.starts_at <= now()
   where c.id = p_customer_id and c.workspace_id = p_workspace_id and c.anonymized_at is null
   group by c.id;
end;
$$;
revoke all on function public.get_master_customer_profile(uuid, uuid) from public, anon;
grant execute on function public.get_master_customer_profile(uuid, uuid) to authenticated;

create function public.set_master_customer_regular_discount(
  p_workspace_id uuid,
  p_customer_id uuid,
  p_percent integer
)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_percent smallint;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_percent is not null and p_percent not between 0 and 100 then
    raise exception 'Discount must be between 0 and 100';
  end if;
  v_percent := nullif(p_percent, 0)::smallint;
  update public.customers
     set regular_discount_percent = v_percent
   where id = p_customer_id
     and workspace_id = p_workspace_id
     and anonymized_at is null;
  if not found then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;
  return v_percent;
end;
$$;
revoke all on function public.set_master_customer_regular_discount(uuid, uuid, integer)
  from public, anon;
grant execute on function public.set_master_customer_regular_discount(uuid, uuid, integer)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Pricing helper: validates overrides and returns line prices + totals.
-- ---------------------------------------------------------------------------
create function private.price_master_booking_lines(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_price_amounts numeric[],
  p_discount_percent integer
)
returns table (line_prices numeric[], list_total numeric, final_total numeric, discount smallint)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_catalog numeric[];
  v_lines numeric[] := '{}';
  v_index integer;
  v_price numeric;
  v_list numeric := 0;
  v_discount integer := coalesce(p_discount_percent, 0);
begin
  if p_price_amounts is not null
     and cardinality(p_price_amounts) <> cardinality(p_service_ids) then
    raise exception 'Price list must match the selected services';
  end if;
  if v_discount < 0 or v_discount > 100 then
    raise exception 'Discount must be between 0 and 100';
  end if;

  select array_agg(s.price_amount order by requested.position)
    into v_catalog
    from unnest(p_service_ids) with ordinality as requested(service_id, position)
    join public.services s
      on s.id = requested.service_id and s.workspace_id = p_workspace_id;

  for v_index in 1..cardinality(p_service_ids) loop
    v_price := coalesce(p_price_amounts[v_index], v_catalog[v_index]);
    if v_price is null or v_price < 0 or v_price > 1000000
       or v_price <> round(v_price, 2) then
      raise exception 'Price must be between 0 and 1000000 with at most 2 decimals';
    end if;
    v_lines := v_lines || v_price;
    v_list := v_list + v_price;
  end loop;

  return query select
    v_lines,
    v_list,
    round(v_list * (100 - v_discount) / 100, 2),
    nullif(v_discount, 0)::smallint;
end;
$$;
revoke all on function private.price_master_booking_lines(uuid, uuid[], numeric[], integer)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Master booking with services: accept price overrides and a discount.
-- ---------------------------------------------------------------------------
drop function public.create_master_recurring_bookings(
  uuid, uuid[], timestamptz, text, integer, integer, date[], uuid, text, text, text, text
);
drop function public.create_master_booking_with_services(
  uuid, uuid[], timestamptz, text, uuid, text, text, text, text
);

create function public.create_master_booking_with_services(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_starts_at timestamptz,
  p_idempotency_key text,
  p_customer_id uuid default null,
  p_name text default null,
  p_email text default null,
  p_phone text default null,
  p_master_note text default null,
  p_price_amounts numeric[] default null,
  p_discount_percent integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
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
     or cardinality(p_service_ids) <> cardinality(array(
       select distinct requested.service_id
         from unnest(p_service_ids) as requested(service_id)
     )) then
    raise exception 'Select between 1 and 20 different services';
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
$$;

revoke all on function public.create_master_booking_with_services(
  uuid, uuid[], timestamptz, text, uuid, text, text, text, text, numeric[], integer
) from public, anon;
grant execute on function public.create_master_booking_with_services(
  uuid, uuid[], timestamptz, text, uuid, text, text, text, text, numeric[], integer
) to authenticated;

-- Recurring series apply the same prices and discount to every occurrence.
create function public.create_master_recurring_bookings(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_starts_at timestamptz,
  p_idempotency_key text,
  p_interval_weeks integer,
  p_occurrence_count integer,
  p_excluded_dates date[] default '{}'::date[],
  p_customer_id uuid default null,
  p_name text default null,
  p_email text default null,
  p_phone text default null,
  p_master_note text default null,
  p_price_amounts numeric[] default null,
  p_discount_percent integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
        p_discount_percent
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
$$;

revoke all on function public.create_master_recurring_bookings(
  uuid, uuid[], timestamptz, text, integer, integer, date[], uuid, text, text, text, text,
  numeric[], integer
) from public, anon;
grant execute on function public.create_master_recurring_bookings(
  uuid, uuid[], timestamptz, text, integer, integer, date[], uuid, text, text, text, text,
  numeric[], integer
) to authenticated;

-- ---------------------------------------------------------------------------
-- Appointment list and customer history expose the original price + discount.
-- ---------------------------------------------------------------------------
drop function public.list_master_appointments(uuid, date, date);
create function public.list_master_appointments(
  p_workspace_id uuid,
  p_from_date date,
  p_to_date date
)
returns table (
  id uuid,
  customer_id uuid,
  customer_name text,
  service_name text,
  duration_minutes integer,
  price_amount numeric,
  paid_amount numeric,
  currency text,
  starts_at timestamptz,
  ends_at timestamptz,
  occupied_starts_at timestamptz,
  occupied_ends_at timestamptz,
  status public.appointment_status,
  source public.appointment_source,
  is_new_customer boolean,
  is_returning_customer boolean,
  master_note text,
  appointment_series_id uuid,
  list_price_amount numeric,
  discount_percent smallint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_month_start timestamptz;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_from_date is null or p_to_date is null or p_to_date < p_from_date then
    raise exception 'Invalid appointment date range';
  end if;
  select workspace.timezone into v_timezone
    from public.workspaces workspace where workspace.id = p_workspace_id;
  v_month_start := date_trunc('month', p_from_date::timestamp) at time zone v_timezone;
  return query
  select appointment.id,
         appointment.customer_id,
         customer.name,
         appointment.service_name_snapshot,
         appointment.duration_minutes_snapshot,
         appointment.price_amount_snapshot,
         appointment.paid_amount,
         appointment.currency_snapshot::text,
         appointment.starts_at,
         appointment.ends_at,
         lower(appointment.occupied_range),
         upper(appointment.occupied_range),
         appointment.status,
         appointment.source,
         (appointment.status = 'completed' and not exists (
           select 1 from public.appointments prior
            where prior.workspace_id = appointment.workspace_id
              and prior.customer_id = appointment.customer_id
              and prior.status = 'completed'
              and prior.starts_at < v_month_start
         )),
         (appointment.status = 'completed' and exists (
           select 1 from public.appointments prior
            where prior.workspace_id = appointment.workspace_id
              and prior.customer_id = appointment.customer_id
              and prior.status = 'completed'
              and prior.starts_at < v_month_start
         )),
         appointment.master_note,
         appointment.appointment_series_id,
         appointment.list_price_amount_snapshot,
         appointment.discount_percent
    from public.appointments appointment
    join public.customers customer on customer.id = appointment.customer_id
   where appointment.workspace_id = p_workspace_id
     and appointment.starts_at < ((p_to_date + 1)::timestamp at time zone v_timezone)
     and appointment.ends_at > (p_from_date::timestamp at time zone v_timezone)
   order by appointment.starts_at;
end;
$$;

revoke all on function public.list_master_appointments(uuid, date, date)
  from public, anon;
grant execute on function public.list_master_appointments(uuid, date, date)
  to authenticated;

drop function public.list_master_customer_history(uuid, uuid);
create function public.list_master_customer_history(
  p_workspace_id uuid,
  p_customer_id uuid
)
returns table (
  id uuid,
  customer_id uuid,
  customer_name text,
  service_name text,
  duration_minutes integer,
  ends_at timestamptz,
  starts_at timestamptz,
  status public.appointment_status,
  price_amount numeric,
  paid_amount numeric,
  currency text,
  source public.appointment_source,
  master_note text,
  list_price_amount numeric,
  discount_percent smallint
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
    select 1 from public.customers c
     where c.id = p_customer_id
       and c.workspace_id = p_workspace_id
       and c.anonymized_at is null
  ) then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;

  return query
  select a.id,
         a.customer_id,
         c.name,
         a.service_name_snapshot,
         a.duration_minutes_snapshot,
         a.ends_at,
         a.starts_at,
         a.status,
         a.price_amount_snapshot,
         a.paid_amount,
         a.currency_snapshot::text,
         a.source,
         a.master_note,
         a.list_price_amount_snapshot,
         a.discount_percent
    from public.appointments a
    join public.customers c on c.id = a.customer_id
   where a.workspace_id = p_workspace_id
     and a.customer_id = p_customer_id
   order by a.starts_at desc, a.id
   limit 200;
end;
$$;

revoke all on function public.list_master_customer_history(uuid, uuid)
  from public, anon;
grant execute on function public.list_master_customer_history(uuid, uuid)
  to authenticated;
