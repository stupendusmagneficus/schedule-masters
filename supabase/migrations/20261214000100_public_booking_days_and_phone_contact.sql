-- Public booking page, step 2 and contact rules.
--
-- 1. get_public_available_days: one call returns, for each day of a window,
--    how many start times are free for the selected services and the first
--    one. The booking page marks days without free time and offers the
--    nearest free time instead of making the customer try day by day.
-- 2. create_public_booking accepts a phone instead of an email. Booking
--    emails are not sent during the pilot, so the page asks for a phone and
--    keeps email optional. At least one of them is required, both are
--    validated when given, and the open-request limit counts by email, or by
--    phone when there is no email.

create function public.get_public_available_days(
  p_slug text,
  p_service_ids uuid[],
  p_from date,
  p_days integer default 21
)
returns table (day date, slot_count integer, first_starts_at timestamptz)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if p_from is null
    or p_days is null
    or p_days < 1
    or p_days > 31
    or p_from < current_date - 1
    or p_from > current_date + 366 then
    raise exception 'Invalid availability window';
  end if;
  if p_service_ids is null
    or cardinality(p_service_ids) < 1
    or cardinality(p_service_ids) > 20 then
    raise exception 'Select between 1 and 20 different services';
  end if;

  return query
  select
    days.day::date,
    count(slots.starts_at)::integer,
    min(slots.starts_at)
  from generate_series(
    p_from::timestamp,
    (p_from + (p_days - 1))::timestamp,
    interval '1 day'
  ) as days(day)
  left join lateral public.get_public_available_slots_for_services(
    p_slug, p_service_ids, days.day::date
  ) slots on true
  group by days.day
  order by days.day;
end;
$$;

revoke all on function public.get_public_available_days(
  text, uuid[], date, integer
) from public;
grant execute on function public.get_public_available_days(
  text, uuid[], date, integer
) to anon, authenticated;

create or replace function public.create_public_booking(
  p_slug text,
  p_service_id uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_starts_at timestamptz,
  p_customer_note text default null,
  p_idempotency_key text default null,
  p_locale text default 'cz'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_timezone text;
  v_auto_confirm boolean;
  v_status public.appointment_status;
  v_max_open integer;
  v_service public.services%rowtype;
  v_customer_id uuid;
  v_appointment public.appointments%rowtype;
  v_request_key text := nullif(trim(p_idempotency_key), '');
  v_existing_response jsonb;
  v_email text := nullif(lower(trim(p_email)), '');
  v_phone text := nullif(trim(p_phone), '');
begin
  if nullif(trim(p_name), '') is null then
    raise exception 'Customer name is required';
  end if;

  -- The master must be able to reach the customer: a phone or an email is
  -- required. The booking page asks for a phone; email is optional while
  -- booking emails are not sent.
  if v_email is null and v_phone is null then
    raise exception 'Customer phone or email is required';
  end if;

  if v_email is not null and (
    length(v_email) > 320
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) then
    raise exception 'Valid customer email is required';
  end if;

  if v_phone is not null and (
    v_phone !~ '^[+0-9 ().\-/]+$'
    or length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 6 and 15
  ) then
    raise exception 'Valid customer phone is required';
  end if;

  if p_locale is null or p_locale not in ('en', 'cz', 'sk', 'ru', 'uk') then
    raise exception 'Unsupported booking locale';
  end if;

  if length(trim(p_name)) > 200
    or length(coalesce(p_phone, '')) > 50
    or length(coalesce(p_customer_note, '')) > 1000
    or length(coalesce(p_idempotency_key, '')) > 100 then
    raise exception 'Booking input is too long';
  end if;

  if v_request_key is null then
    raise exception 'Idempotency key is required';
  end if;

  select bl.workspace_id, w.timezone, w.public_booking_auto_confirm
  into v_workspace_id, v_timezone, v_auto_confirm
  from public.booking_links bl
  join public.workspaces w on w.id = bl.workspace_id
  where bl.slug = lower(trim(p_slug))
    and bl.is_active = true
    and w.status = 'active';

  select * into v_service
  from public.services s
  where s.id = p_service_id
    and s.workspace_id = v_workspace_id
    and s.is_active = true
    and s.archived_at is null;

  if v_workspace_id is null or v_service.id is null then
    raise exception 'Booking link or service is not available';
  end if;

  insert into public.public_booking_requests (workspace_id, idempotency_key)
  values (v_workspace_id, v_request_key)
  on conflict (workspace_id, idempotency_key) do nothing;

  select response into v_existing_response
  from public.public_booking_requests
  where workspace_id = v_workspace_id
    and idempotency_key = v_request_key
  for update;

  if v_existing_response is not null then
    return v_existing_response;
  end if;

  perform public.enforce_public_booking_quota(v_workspace_id);

  v_status := case when v_auto_confirm then 'confirmed' else 'pending' end;
  v_max_open := case when v_auto_confirm then 5 else 3 end;

  -- Serialized by the workspace quota lock above. Without a human gate
  -- (automatic confirmation) one contact may hold at most 5 future
  -- public bookings; otherwise at most 3 future pending requests.
  if (
    select count(*)
      from public.appointments a
      join public.customers c on c.id = a.customer_id
     where a.workspace_id = v_workspace_id
       and a.source = 'public_booking'
       and a.status = any (
         case when v_auto_confirm
           then array['pending', 'confirmed']::public.appointment_status[]
           else array['pending']::public.appointment_status[]
         end
       )
       and a.starts_at > now()
       and c.workspace_id = v_workspace_id
       and (
         -- A request is identified by its email, or by its phone when
         -- the customer left no email.
         (v_email is not null and c.normalized_email = v_email)
         or (v_email is null and c.normalized_phone = v_phone)
       )
  ) >= v_max_open then
    raise exception 'Too many pending requests for this email';
  end if;

  if not exists (
    select 1
    from public.get_public_available_slots(
      p_slug,
      p_service_id,
      (p_starts_at at time zone v_timezone)::date
    ) slot
    where slot.starts_at = p_starts_at
  ) then
    raise exception 'Selected time is no longer available';
  end if;

  -- Anonymous contact data is never sufficient proof of ownership of an
  -- existing customer profile. Public requests always get a guest identity.
  insert into public.customers (
    workspace_id, name, email, phone, normalized_email, normalized_phone
  )
  values (
    v_workspace_id, trim(p_name), v_email, v_phone, v_email, v_phone
  )
  returning id into v_customer_id;

  insert into public.appointments (
    workspace_id, customer_id, service_id, service_name_snapshot,
    duration_minutes_snapshot, price_amount_snapshot, currency_snapshot,
    buffer_before_minutes_snapshot, buffer_after_minutes_snapshot,
    starts_at, ends_at, status, source, customer_note, customer_locale,
    confirmed_at
  )
  values (
    v_workspace_id, v_customer_id, v_service.id, v_service.name,
    v_service.duration_minutes, v_service.price_amount, v_service.currency,
    v_service.buffer_before_minutes, v_service.buffer_after_minutes,
    p_starts_at,
    p_starts_at + make_interval(mins => v_service.duration_minutes),
    v_status, 'public_booking', nullif(trim(p_customer_note), ''), p_locale,
    case when v_status = 'confirmed' then now() end
  )
  returning * into v_appointment;

  insert into public.appointment_events (
    appointment_id, to_status, event_type
  )
  values (v_appointment.id, v_status, 'created');

  v_existing_response := jsonb_build_object(
    'id', v_appointment.id,
    'startsAt', v_appointment.starts_at,
    'endsAt', v_appointment.ends_at,
    'serviceName', v_appointment.service_name_snapshot,
    'status', v_appointment.status
  );

  update public.public_booking_requests
  set response = v_existing_response
  where workspace_id = v_workspace_id
    and idempotency_key = v_request_key;

  return v_existing_response;
exception
  when exclusion_violation then
    raise exception 'Selected time is no longer available';
end;
$$;