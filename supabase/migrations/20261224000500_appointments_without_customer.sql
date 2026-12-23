-- A booking without a client (owner feedback 23.12): the master names it,
-- e.g. "Boxing" or "Manicure swap with a colleague". It is an ordinary row of
-- the calendar that takes its time, but it has no client, service or price,
-- so it never counts as a visit: no finance, no pushes, nothing to close.
-- The title is stored as the service name snapshot.

alter table public.appointments alter column customer_id drop not null;

alter table public.appointments
  add constraint appointments_customerless_shape check (
    customer_id is not null
    or (
      source = 'master_created'
      and status = 'confirmed'
      and service_id is null
      and price_amount_snapshot = 0
      and service_name_snapshot = btrim(service_name_snapshot)
      and length(service_name_snapshot) between 1 and 120
    )
  );

comment on column public.appointments.customer_id is
  'Null for a booking without a client; service_name_snapshot is its title.';

-- Validates the input, locks the local date and tells whether the booking has
-- to be marked overlap_allowed. Time outside the working hours is normal for
-- such a booking; time taken by a booking or a break needs a confirmation.
create function private.check_customerless_appointment_time(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_title text,
  p_starts_at timestamptz,
  p_duration_minutes integer,
  p_master_note text,
  p_location_id uuid,
  p_allow_overlap boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_date date;
  v_range tstzrange;
begin
  if p_title is null or length(btrim(p_title)) not between 1 and 120 then
    raise exception 'Booking title must have 1 to 120 characters';
  end if;
  if p_starts_at is null or p_duration_minutes is null
     or p_duration_minutes not between 5 and 1440 then
    raise exception 'Booking must have a valid time';
  end if;
  if length(p_master_note) > 1000 then
    raise exception 'Appointment note must be 1000 characters or fewer';
  end if;
  if p_location_id is not null and not exists (
    select 1 from public.workspace_locations l
     where l.id = p_location_id and l.workspace_id = p_workspace_id
  ) then
    raise exception 'Place not found' using errcode = 'P0002';
  end if;

  select w.timezone into v_timezone
    from public.workspaces w
   where w.id = p_workspace_id and w.status = 'active';
  if v_timezone is null then
    raise exception 'Workspace is not active';
  end if;

  v_date := (p_starts_at at time zone v_timezone)::date;
  v_range := tstzrange(
    p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), '[)'
  );
  -- The day grid shows a booking inside one local day.
  if upper(v_range) >= (v_date + 1)::timestamp at time zone v_timezone then
    raise exception 'Booking must end on the same day';
  end if;

  -- Same key as the booking trigger and personal blocks.
  perform pg_advisory_xact_lock(
    hashtextextended(p_workspace_id::text || ':' || v_date::text, 0)
  );

  if exists (
    select 1 from public.appointments a
     where a.workspace_id = p_workspace_id
       and a.id is distinct from p_appointment_id
       and a.status in ('pending', 'confirmed')
       and a.occupied_range && v_range
  ) or exists (
    select 1 from public.availability_exceptions ae
     where ae.workspace_id = p_workspace_id
       and ae.kind = 'blocked'
       and ae.starts_at < upper(v_range)
       and ae.ends_at > lower(v_range)
  ) then
    if not coalesce(p_allow_overlap, false) then
      raise exception 'Selected time is no longer available';
    end if;
    return true;
  end if;

  -- The schedule trigger rejects a closed or shortened day otherwise.
  return exists (
    select 1 from public.availability_date_overrides o
     where o.workspace_id = p_workspace_id
       and o.work_date = v_date
       and (
         o.override_kind = 'closed'
         or not (v_range <@ tstzrange(
           (v_date + o.start_local_time) at time zone v_timezone,
           (v_date + o.end_local_time) at time zone v_timezone,
           '[)'
         ))
       )
  );
end;
$$;

revoke all on function private.check_customerless_appointment_time(
  uuid, uuid, text, timestamptz, integer, text, uuid, boolean
) from public, anon, authenticated;

create function public.create_master_customerless_appointment(
  p_workspace_id uuid,
  p_title text,
  p_starts_at timestamptz,
  p_duration_minutes integer,
  p_idempotency_key text,
  p_master_note text default null,
  p_location_id uuid default null,
  p_allow_overlap boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_key text := nullif(btrim(p_idempotency_key), '');
  v_response jsonb;
  v_overlap_allowed boolean;
  v_currency char(3);
  v_id uuid;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if v_request_key is null or length(v_request_key) > 100 then
    raise exception 'Idempotency key is required';
  end if;

  -- A retry after a lost answer returns the booking made the first time.
  perform pg_advisory_xact_lock(
    hashtextextended(p_workspace_id::text || ':' || v_request_key, 0)
  );
  select r.response into v_response
    from private.master_booking_requests r
   where r.workspace_id = p_workspace_id
     and r.idempotency_key = v_request_key;
  if v_response is not null then
    return (v_response->>'id')::uuid;
  end if;

  v_overlap_allowed := private.check_customerless_appointment_time(
    p_workspace_id, null, p_title, p_starts_at, p_duration_minutes,
    p_master_note, p_location_id, p_allow_overlap
  );
  -- The price is always 0; the currency only keeps day totals in one currency.
  select s.currency into v_currency
    from public.services s
   where s.workspace_id = p_workspace_id
   order by s.created_at, s.id limit 1;

  insert into public.appointments (
    workspace_id, customer_id, service_id, service_name_snapshot,
    duration_minutes_snapshot, price_amount_snapshot, currency_snapshot,
    starts_at, ends_at, status, source, master_note, confirmed_at,
    location_id, overlap_allowed
  ) values (
    p_workspace_id, null, null, btrim(p_title),
    p_duration_minutes, 0, coalesce(v_currency, 'CZK'),
    p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes),
    'confirmed', 'master_created', nullif(btrim(p_master_note), ''), now(),
    p_location_id, v_overlap_allowed
  ) returning id into v_id;

  insert into public.appointment_events (
    appointment_id, from_status, to_status, event_type, created_by
  ) values (v_id, null, 'confirmed', 'created', auth.uid());

  insert into private.master_booking_requests (
    workspace_id, idempotency_key, response
  ) values (p_workspace_id, v_request_key, jsonb_build_object('id', v_id));

  return v_id;
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$$;

-- Saves the whole booking: the form sends every field, a drag in the week
-- view sends the same ones with a new start.
create function public.update_master_customerless_appointment(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_title text,
  p_starts_at timestamptz,
  p_duration_minutes integer,
  p_master_note text default null,
  p_location_id uuid default null,
  p_allow_overlap boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_overlap_allowed boolean;
  v_moved boolean;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  select * into v_appointment
    from public.appointments a
   where a.id = p_appointment_id
     and a.workspace_id = p_workspace_id
     and a.customer_id is null
   for update;
  if v_appointment.id is null then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;

  v_moved := p_starts_at is distinct from v_appointment.starts_at;
  -- Renaming a booking whose overlap was confirmed must not ask again.
  v_overlap_allowed := private.check_customerless_appointment_time(
    p_workspace_id, p_appointment_id, p_title, p_starts_at,
    p_duration_minutes, p_master_note, p_location_id,
    coalesce(p_allow_overlap, false) or (
      v_appointment.overlap_allowed
      and not v_moved
      and p_duration_minutes <= v_appointment.duration_minutes_snapshot
    )
  );

  update public.appointments
     set service_name_snapshot = btrim(p_title),
         starts_at = p_starts_at,
         ends_at = p_starts_at + make_interval(mins => p_duration_minutes),
         duration_minutes_snapshot = p_duration_minutes,
         master_note = nullif(btrim(p_master_note), ''),
         location_id = p_location_id,
         overlap_allowed = v_overlap_allowed
   where id = p_appointment_id;
  update public.appointment_services
     set service_name_snapshot = btrim(p_title),
         duration_minutes_snapshot = p_duration_minutes
   where appointment_id = p_appointment_id;

  if v_moved then
    insert into public.appointment_events (
      appointment_id, from_status, to_status, event_type, created_by
    ) values (
      p_appointment_id, 'confirmed', 'confirmed', 'rescheduled', auth.uid()
    );
  end if;
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$$;

-- There is no client to answer to, so the row goes away like a break does.
create function public.delete_master_customerless_appointment(
  p_workspace_id uuid,
  p_appointment_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  delete from public.appointments a
   where a.id = p_appointment_id
     and a.workspace_id = p_workspace_id
     and a.customer_id is null;
  if not found then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.create_master_customerless_appointment(
  uuid, text, timestamptz, integer, text, text, uuid, boolean
) from public, anon;
grant execute on function public.create_master_customerless_appointment(
  uuid, text, timestamptz, integer, text, text, uuid, boolean
) to authenticated;
revoke all on function public.update_master_customerless_appointment(
  uuid, uuid, text, timestamptz, integer, text, uuid, boolean
) from public, anon;
grant execute on function public.update_master_customerless_appointment(
  uuid, uuid, text, timestamptz, integer, text, uuid, boolean
) to authenticated;
revoke all on function public.delete_master_customerless_appointment(uuid, uuid)
  from public, anon;
grant execute on function public.delete_master_customerless_appointment(uuid, uuid)
  to authenticated;

-- The calendar lists bookings without a client too: customer_id is null and
-- customer_name carries the title, so older app versions show them as well.
create or replace function public.list_master_appointments(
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
  discount_percent smallint,
  location_id uuid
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
         coalesce(customer.name, appointment.service_name_snapshot),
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
         appointment.discount_percent,
         appointment.location_id
    from public.appointments appointment
    left join public.customers customer on customer.id = appointment.customer_id
   where appointment.workspace_id = p_workspace_id
     and appointment.starts_at < ((p_to_date + 1)::timestamp at time zone v_timezone)
     and appointment.ends_at > (p_from_date::timestamp at time zone v_timezone)
   order by appointment.starts_at;
end;
$$;

-- Reports and reminders below count visits of clients only.
create or replace function public.get_master_finance_report(
  p_workspace_id uuid,
  p_from_date date,
  p_to_date date,
  p_as_of timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_from timestamptz;
  v_to timestamptz;
  v_report jsonb;
begin
  if auth.uid() is null or not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_from_date is null or p_to_date is null or p_to_date < p_from_date
     or p_as_of is null then
    raise exception 'Invalid finance date range';
  end if;

  select workspace.timezone into v_timezone
    from public.workspaces workspace where workspace.id = p_workspace_id;
  v_from := p_from_date::timestamp at time zone v_timezone;
  v_to := (p_to_date + 1)::timestamp at time zone v_timezone;

  with selected as materialized (
    select appointment.customer_id,
           appointment.duration_minutes_snapshot,
           appointment.paid_amount,
           appointment.price_amount_snapshot,
           upper(trim(appointment.currency_snapshot::text)) as currency,
           appointment.starts_at,
           (appointment.starts_at at time zone v_timezone)::date as local_date,
           appointment.status
      from public.appointments appointment
     where appointment.workspace_id = p_workspace_id
       and appointment.customer_id is not null
       and appointment.starts_at >= v_from
       and appointment.starts_at < v_to
  ),
  totals as (
    select count(*)::bigint as appointment_count,
           count(*) filter (where status = 'completed')::bigint as completed_count,
           count(*) filter (
             where status in ('pending','confirmed') and starts_at >= p_as_of
           )::bigint as upcoming_count,
           count(*) filter (
             where status in ('cancelled_by_customer','cancelled_by_master')
           )::bigint as canceled_count,
           count(*) filter (where status = 'no_show')::bigint as no_show_count,
           coalesce(sum(duration_minutes_snapshot) filter (
             where status = 'completed'
                or (status in ('pending','confirmed') and starts_at >= p_as_of)
           ),0)::bigint as booked_minutes
      from selected
  ),
  completed_customers as (
    select distinct customer_id from selected where status = 'completed'
  ),
  customer_types as (
    select customer.customer_id,
           exists (
             select 1 from public.appointments prior
              where prior.workspace_id = p_workspace_id
                and prior.customer_id = customer.customer_id
                and prior.status = 'completed'
                and prior.starts_at < v_from
           ) as visited_before
      from completed_customers customer
  ),
  customer_totals as (
    select count(*) filter (where not visited_before)::bigint as new_count,
           count(*) filter (where visited_before)::bigint as returning_count
      from customer_types
  ),
  paid as (
    select currency, sum(paid_amount) as amount
      from selected where status = 'completed'
     group by currency
  ),
  expected as (
    select currency, sum(price_amount_snapshot) as amount
      from selected
     where status in ('pending','confirmed') and starts_at >= p_as_of
     group by currency
  ),
  weekly as (
    select (local_date - p_from_date) / 7 as week_index,
           currency,
           sum(paid_amount) as amount
      from selected where status = 'completed'
     group by (local_date - p_from_date) / 7, currency
  )
  select jsonb_build_object(
    'appointmentCount', totals.appointment_count,
    'bookedMinutes', totals.booked_minutes,
    'canceledCount', totals.canceled_count,
    'completedCount', totals.completed_count,
    'expectedByCurrency', coalesce(
      (select jsonb_object_agg(currency, amount) from expected), '{}'::jsonb
    ),
    'newCustomerCount', customer_totals.new_count,
    'noShowCount', totals.no_show_count,
    'paidByCurrency', coalesce(
      (select jsonb_object_agg(currency, amount) from paid), '{}'::jsonb
    ),
    'returningCustomerCount', customer_totals.returning_count,
    'upcomingCount', totals.upcoming_count,
    'weeklyPaid', coalesce(
      (select jsonb_agg(
        jsonb_build_object(
          'weekIndex', week_index,
          'currency', currency,
          'amount', amount
        ) order by week_index, currency
      ) from weekly), '[]'::jsonb
    )
  ) into v_report
  from totals cross join customer_totals;

  return v_report;
end;
$$;

create or replace function private.master_day_facts(
  p_workspace_id uuid,
  p_timezone text,
  p_local_date date,
  p_now timestamptz
)
returns table (
  confirmed_count integer,
  pending_count integer,
  first_starts_at timestamptz,
  last_ends_at timestamptz,
  unclosed_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*) filter (where a.status = 'confirmed')::integer,
    count(*) filter (where a.status = 'pending' and a.starts_at > p_now)::integer,
    min(a.starts_at) filter (where a.status = 'confirmed'),
    max(a.ends_at) filter (where a.status in ('confirmed', 'completed', 'no_show')),
    count(*) filter (where a.status = 'confirmed' and a.ends_at <= p_now)::integer
    from public.appointments a
   where a.workspace_id = p_workspace_id
     and a.customer_id is not null
     and a.starts_at >= p_local_date::timestamp at time zone p_timezone
     and a.starts_at < (p_local_date + 1)::timestamp at time zone p_timezone;
$$;

create or replace function private.master_unclosed_past_facts(
  p_workspace_id uuid,
  p_timezone text,
  p_today date
)
returns table (unclosed_count integer, oldest_date date)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer,
         min((a.starts_at at time zone p_timezone)::date)
    from public.appointments a
   where a.workspace_id = p_workspace_id
     and a.customer_id is not null
     and a.status = 'confirmed'
     and a.starts_at >= (p_today - 30)::timestamp at time zone p_timezone
     and a.starts_at < p_today::timestamp at time zone p_timezone;
$$;
