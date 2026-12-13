-- Optional automatic confirmation of online bookings.
-- When workspaces.public_booking_auto_confirm is true, create_public_booking
-- (and therefore create_public_booking_with_services, which wraps it) creates
-- the appointment as 'confirmed' with the same availability, quota and
-- exclusion checks. The existing email trigger sends the customer the
-- 'accepted' email for a created+confirmed appointment; the master gets a
-- 'new_confirmed_booking' push instead of the 'new_request' one. Badge counts
-- keep counting pending requests only.
alter table public.workspaces
  add column public_booking_auto_confirm boolean not null default false;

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

  if v_email is null
    or length(v_email) > 320
    or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Valid customer email is required';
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
  -- (automatic confirmation) an email may hold at most 5 future public
  -- bookings; otherwise at most 3 future pending requests.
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
       and c.normalized_email = v_email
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

alter table public.master_push_outbox
  drop constraint master_push_outbox_event_check,
  add constraint master_push_outbox_event_check check (
    event in ('new_request', 'new_confirmed_booking', 'customer_cancelled', 'customer_confirmed')
  );

create or replace function private.queue_master_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_event text;
begin
  begin
    select * into v_appointment from public.appointments where id = new.appointment_id;
    if v_appointment.id is null then
      return new;
    end if;

    if new.event_type = 'created'
      and v_appointment.source = 'public_booking'
      and v_appointment.status = 'pending' then
      v_event := 'new_request';
    elsif new.event_type = 'created'
      and v_appointment.source = 'public_booking'
      and v_appointment.status = 'confirmed' then
      -- Online booking confirmed automatically (workspace setting).
      v_event := 'new_confirmed_booking';
    elsif new.event_type = 'confirmed'
      and new.from_status is distinct from new.to_status
      and new.created_by is null then
      v_event := 'customer_confirmed';
    elsif new.event_type = 'cancelled'
      and new.from_status is distinct from new.to_status
      and new.to_status = 'cancelled_by_customer' then
      v_event := 'customer_cancelled';
    end if;

    if v_event is not null then
      insert into public.master_push_outbox (workspace_id, appointment_id, event, event_key)
      values (
        v_appointment.workspace_id,
        v_appointment.id,
        v_event,
        'appointment:' || v_appointment.id::text || ':' || v_event
      )
      on conflict (event_key) do nothing;
    end if;
  exception when others then
    raise warning 'master push enqueue failed: %', sqlerrm;
  end;
  return new;
end;
$$;

create or replace function public.prepare_master_push(p_id uuid, p_attempt integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.master_push_outbox%rowtype;
  v_appointment public.appointments%rowtype;
  v_expected public.appointment_status;
  v_owner uuid;
  v_locale text;
  v_tokens text[];
  v_timezone text;
  v_customer_name text;
begin
  select * into v_job from public.master_push_outbox where id = p_id for update;
  if v_job.id is null
    or v_job.status <> 'processing'
    or (p_attempt is not null and v_job.attempts <> p_attempt) then
    return jsonb_build_object('deliver', false);
  end if;

  v_expected := (case v_job.event
    when 'new_request' then 'pending'
    when 'new_confirmed_booking' then 'confirmed'
    when 'customer_confirmed' then 'confirmed'
    else 'cancelled_by_customer'
  end)::public.appointment_status;

  select * into v_appointment from public.appointments where id = v_job.appointment_id for share;

  -- Never push stale news (for example when delivery is first enabled).
  if v_appointment.id is null
    or v_appointment.status <> v_expected
    or v_appointment.starts_at <= now()
    or v_job.created_at < now() - interval '6 hours' then
    update public.master_push_outbox
       set status = 'superseded', finalized_at = now(), processing_at = null
     where id = p_id;
    return jsonb_build_object('deliver', false);
  end if;

  select m.user_id,
         case when u.raw_user_meta_data->>'locale' in ('en', 'cz', 'sk', 'ru', 'uk')
           then u.raw_user_meta_data->>'locale' else 'en' end
    into v_owner, v_locale
    from public.workspace_members m
    join auth.users u on u.id = m.user_id
   where m.workspace_id = v_job.workspace_id and m.role = 'owner'
   order by m.created_at, m.user_id
   limit 1;

  select coalesce(array_agg(d.expo_push_token order by d.last_registered_at desc), '{}')
    into v_tokens
    from public.master_push_devices d
   where d.user_id = v_owner and d.disabled_at is null;

  if v_owner is null or cardinality(v_tokens) = 0 then
    update public.master_push_outbox
       set status = 'no_devices', finalized_at = now(), processing_at = null
     where id = p_id;
    return jsonb_build_object('deliver', false);
  end if;

  select w.timezone into v_timezone from public.workspaces w where w.id = v_job.workspace_id;
  select c.name into v_customer_name
    from public.customers c
   where c.id = v_appointment.customer_id and c.workspace_id = v_job.workspace_id;

  return jsonb_build_object(
    'deliver', true,
    'event', v_job.event,
    'appointmentId', v_appointment.id,
    'workspaceId', v_job.workspace_id,
    'tokens', to_jsonb(v_tokens),
    'locale', v_locale,
    'customerName', v_customer_name,
    'serviceName', v_appointment.service_name_snapshot,
    'startsAt', v_appointment.starts_at,
    'timezone', v_timezone,
    'badge', (
      select count(*)::integer
        from public.appointments a
       where a.workspace_id = v_job.workspace_id
         and a.status = 'pending'
         and a.source = 'public_booking'
         and a.starts_at > now()
    )
  );
end;
$$;

-- Profile settings: optional p_auto_confirm (null keeps the current value, so
-- older app builds that omit it keep working).
drop function public.update_master_workspace_preferences(uuid, text, text, integer, integer);
create function public.update_master_workspace_preferences(
  p_workspace_id uuid,
  p_name text,
  p_slug text,
  p_booking_interval_minutes integer,
  p_notice_minutes integer,
  p_auto_confirm boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text := lower(btrim(p_slug));
  v_auto_confirm boolean;
begin
  -- Reuse the owner/auth and notice validation, and hold the workspace row lock
  -- for the whole atomic operation. Any subsequent error rolls this update back.
  perform public.update_master_public_booking_notice(p_workspace_id, p_notice_minutes);

  if p_name is null or length(btrim(p_name)) not between 1 and 120 then
    raise exception using message = 'Workspace name must contain 1 to 120 characters';
  end if;
  if v_slug is null or v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception using message = 'Booking slug is invalid';
  end if;
  if p_booking_interval_minutes is null or p_booking_interval_minutes < 5
     or p_booking_interval_minutes > 420 or p_booking_interval_minutes % 5 <> 0 then
    raise exception using message = 'Booking interval must be between 5 and 420 minutes in 5-minute increments';
  end if;

  if not exists (select 1 from public.booking_links where workspace_id = p_workspace_id) then
    raise exception using message = 'Workspace booking link is missing';
  end if;
  if exists (select 1 from public.workspaces where slug = v_slug and id <> p_workspace_id)
     or exists (select 1 from public.booking_links where slug = v_slug and workspace_id <> p_workspace_id) then
    raise exception using message = 'Booking slug is already taken';
  end if;

  update public.workspaces
     set name = btrim(p_name), slug = v_slug,
         booking_interval_minutes = p_booking_interval_minutes,
         public_booking_auto_confirm = coalesce(p_auto_confirm, public_booking_auto_confirm)
   where id = p_workspace_id
   returning public_booking_auto_confirm into v_auto_confirm;
  update public.booking_links set slug = v_slug where workspace_id = p_workspace_id;

  return jsonb_build_object(
    'workspace_id', p_workspace_id, 'name', btrim(p_name), 'slug', v_slug,
    'booking_interval_minutes', p_booking_interval_minutes,
    'public_booking_min_notice_minutes', p_notice_minutes,
    'public_booking_auto_confirm', v_auto_confirm
  );
exception
  -- Unique indexes also protect concurrent attempts to claim the same slug.
  when unique_violation then
    raise exception using message = 'Booking slug is already taken';
end;
$$;

revoke all on function public.update_master_workspace_preferences(uuid, text, text, integer, integer, boolean)
  from public, anon;
grant execute on function public.update_master_workspace_preferences(uuid, text, text, integer, integer, boolean)
  to authenticated;

notify pgrst, 'reload schema';
