-- Taking payment with the services of the visit (owner feedback 23.12): every
-- service has its own price and discount, a service done on the spot can be
-- added, and tips are a separate amount. Everything is saved in one step.

-- The part of a payment that is a tip. It stays inside amount, so received
-- totals and EET keep counting the whole sum that was accepted.
alter table public.appointment_payments
  add column tip_amount numeric(10, 2) not null default 0,
  add constraint appointment_payments_tip_within_amount check (
    abs(tip_amount) <= abs(amount) and tip_amount * amount >= 0
  );

create or replace function private.appointment_payment_json(p public.appointment_payments)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'appointmentId', p.appointment_id,
    'amount', p.amount,
    'tipAmount', p.tip_amount,
    'currency', p.currency,
    'method', p.method,
    'paidAt', p.paid_at,
    'voidsPaymentId', p.voids_payment_id,
    'eet', (
      select jsonb_build_object(
        'status', m.status,
        'pok', m.pok,
        'receiptNumber', m.receipt_number,
        'errorCode', m.error_code
      )
        from public.eet_messages m
       where m.payment_id = p.id
    )
  );
$$;

create function private.appointment_tip_total(p_appointment_id uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(p.tip_amount), 0)
    from public.appointment_payments p
   where p.appointment_id = p_appointment_id;
$$;
revoke all on function private.appointment_tip_total(uuid)
  from public, anon, authenticated;

create or replace function private.appointment_settlement_json(
  p_appointment_id uuid,
  p_payment jsonb
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'payment', p_payment,
    'paidAmount', a.paid_amount,
    'tipAmount', private.appointment_tip_total(a.id),
    'priceAmount', a.price_amount_snapshot,
    'listPriceAmount',
      coalesce(a.list_price_amount_snapshot, a.price_amount_snapshot),
    'discountPercent', a.discount_percent,
    'serviceName', a.service_name_snapshot
  )
    from public.appointments a
   where a.id = p_appointment_id;
$$;

-- A cancellation takes the tip back too, whichever function records it.
create function private.void_payment_tip()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select -p.tip_amount into strict new.tip_amount
    from public.appointment_payments p
   where p.id = new.voids_payment_id;
  return new;
end;
$$;
revoke all on function private.void_payment_tip()
  from public, anon, authenticated, service_role;

create trigger appointment_payments_void_tip
  before insert on public.appointment_payments
  for each row when (new.voids_payment_id is not null)
  execute function private.void_payment_tip();

-- As before, but a tip does not count as payment for the services.
create or replace function public.unsettle_master_appointment_payment(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_payment jsonb;
  v_tips numeric;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select a.* into v_appointment
    from public.appointments a
    join public.appointment_payments p on p.appointment_id = a.id
   where p.id = p_payment_id
   for update of a;
  if not found then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if not public.is_workspace_member(v_appointment.workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  v_tips := private.appointment_tip_total(v_appointment.id);
  v_payment := public.void_master_appointment_payment(p_payment_id) -> 'payment';
  if v_appointment.discount_percent is null
     and v_appointment.list_price_amount_snapshot
       > v_appointment.price_amount_snapshot
     and v_appointment.paid_amount - v_tips
       = v_appointment.price_amount_snapshot
     and v_appointment.status = 'completed' then
    perform public.set_master_appointment_discount(
      v_appointment.workspace_id, v_appointment.id
    );
  end if;

  return private.appointment_settlement_json(v_appointment.id, v_payment);
end;
$$;

-- Saves the services of a visit, its payment and the tip, and completes the
-- visit. p_lines is an ordered list of
--   {"position": 1, "serviceId": "...", "listPrice": 1400, "price": 1300}
-- for a service already in the visit (it keeps its saved name and duration)
-- or the same with "position": null for one added from the catalog. Services
-- left out are removed. The time of the visit never changes: it is over.
-- What is received for the services below their price becomes a discount.
create function public.checkout_master_appointment(
  p_appointment_id uuid,
  p_lines jsonb,
  p_amount numeric,
  p_tip_amount numeric default 0,
  p_method public.payment_method default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_old public.appointment_services[];
  v_payment public.appointment_payments%rowtype;
  v_payment_id uuid;
  v_line_count integer;
  v_total numeric;
  v_name text;
  v_service_id uuid;
  v_received numeric;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_appointment
    from public.appointments a
   where a.id = p_appointment_id
   for update;
  if not found then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;
  if not public.is_workspace_member(v_appointment.workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Invalid appointment payment amount';
  end if;
  if p_tip_amount is null
     or p_tip_amount < 0
     or p_tip_amount > p_amount
     or p_tip_amount <> round(p_tip_amount, 2) then
    raise exception 'Invalid tip amount';
  end if;
  if p_lines is null
     or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) not between 1 and 20 then
    raise exception 'Select between 1 and 20 services';
  end if;
  if exists (
    select 1
      from jsonb_to_recordset(p_lines)
        as l("listPrice" numeric, "price" numeric)
     where l."price" is null
        or l."listPrice" is null
        or l."price" < 0
        or l."listPrice" < l."price"
        or l."listPrice" > 1000000
        or l."price" <> round(l."price", 2)
        or l."listPrice" <> round(l."listPrice", 2)
  ) then
    raise exception 'Price must be between 0 and 1000000 with at most 2 decimals';
  end if;

  if v_appointment.status = 'confirmed' then
    if v_appointment.starts_at > now() then
      raise exception 'Appointment has not started yet';
    end if;
    perform public.set_appointment_status(v_appointment.id, 'completed');
  elsif v_appointment.status <> 'completed' then
    raise exception 'Payment can only be recorded for completed appointments';
  end if;

  select array_agg(aps) into v_old
    from public.appointment_services aps
   where aps.appointment_id = v_appointment.id;
  delete from public.appointment_services
   where appointment_id = v_appointment.id;

  -- A line that matches neither the visit nor the catalog is not inserted,
  -- so the count below catches a visit changed on another device.
  with requested as (
    select l.ordinality::integer as new_position,
           (l.item ->> 'position')::integer as old_position,
           (l.item ->> 'serviceId')::uuid as service_id,
           (l.item ->> 'listPrice')::numeric as list_price,
           (l.item ->> 'price')::numeric as price
      from jsonb_array_elements(p_lines) with ordinality as l(item, ordinality)
  ), resolved as (
    select r.new_position, r.list_price, r.price, o.service_id,
           o.service_name_snapshot as name,
           o.duration_minutes_snapshot as duration,
           o.currency_snapshot as currency,
           o.buffer_before_minutes_snapshot as buffer_before,
           o.buffer_after_minutes_snapshot as buffer_after
      from requested r
      join unnest(v_old) o
        on o.position = r.old_position
       and o.service_id is not distinct from r.service_id
    union all
    select r.new_position, r.list_price, r.price, s.id, s.name,
           s.duration_minutes, s.currency,
           s.buffer_before_minutes, s.buffer_after_minutes
      from requested r
      join public.services s
        on s.id = r.service_id
       and s.workspace_id = v_appointment.workspace_id
       and s.is_active
       and s.archived_at is null
     where r.old_position is null
  )
  insert into public.appointment_services (
    appointment_id, workspace_id, position, service_id,
    service_name_snapshot, duration_minutes_snapshot, price_amount_snapshot,
    list_price_amount_snapshot, currency_snapshot,
    buffer_before_minutes_snapshot, buffer_after_minutes_snapshot
  )
  select v_appointment.id, v_appointment.workspace_id, r.new_position,
         r.service_id, r.name, r.duration, r.price,
         nullif(r.list_price, r.price), r.currency,
         r.buffer_before, r.buffer_after
    from resolved r
   where r.currency = v_appointment.currency_snapshot;
  get diagnostics v_line_count = row_count;
  if v_line_count <> jsonb_array_length(p_lines)
     or (
       select count(l."position") <> count(distinct l."position")
         from jsonb_to_recordset(p_lines) as l("position" integer)
     ) then
    raise exception 'One or more selected services are unavailable';
  end if;

  select sum(aps.price_amount_snapshot),
         string_agg(aps.service_name_snapshot, ' + ' order by aps.position),
         (array_agg(aps.service_id order by aps.position))[1]
    into v_total, v_name, v_service_id
    from public.appointment_services aps
   where aps.appointment_id = v_appointment.id;
  update public.appointments
     set service_id = v_service_id,
         service_name_snapshot = v_name,
         price_amount_snapshot = v_total,
         list_price_amount_snapshot = v_total,
         discount_percent = null
   where id = v_appointment.id;

  if p_amount > 0 then
    v_payment_id := (
      public.record_master_appointment_payment(
        v_appointment.id, p_amount, p_method
      ) -> 'payment' ->> 'id'
    )::uuid;
    update public.appointment_payments p
       set tip_amount = p_tip_amount
     where p.id = v_payment_id
    returning * into v_payment;
  end if;

  select a.paid_amount - private.appointment_tip_total(a.id) into v_received
    from public.appointments a
   where a.id = v_appointment.id;
  if v_received < v_total then
    perform public.set_master_appointment_discount(
      v_appointment.workspace_id, v_appointment.id, null, v_total - v_received
    );
  end if;

  return private.appointment_settlement_json(
    v_appointment.id,
    case when v_payment_id is not null
      then private.appointment_payment_json(v_payment)
    end
  );
end;
$$;
revoke all on function public.checkout_master_appointment(
  uuid, jsonb, numeric, numeric, public.payment_method
) from public, anon;
grant execute on function public.checkout_master_appointment(
  uuid, jsonb, numeric, numeric, public.payment_method
) to authenticated;

-- Same as before, except that tips do not count towards the price when a paid
-- visit moves to the future and its discount from the payment is taken back.
create or replace function public.reschedule_master_appointment(p_workspace_id uuid, p_appointment_id uuid, p_starts_at timestamp with time zone, p_allow_overlap boolean DEFAULT false, p_cancel_payment boolean DEFAULT false, p_duration_minutes integer[] DEFAULT NULL::integer[])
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
  v_tips numeric;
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
      v_tips := private.appointment_tip_total(v_appointment.id);
      perform private.void_appointment_payments(v_appointment.id);
      -- A discount given as an amount on a visit paid in full came from that
      -- payment, as in unsettle_master_appointment_payment.
      if v_appointment.discount_percent is null
         and v_appointment.list_price_amount_snapshot
           > v_appointment.price_amount_snapshot
         and v_appointment.paid_amount - v_tips
           = v_appointment.price_amount_snapshot then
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

notify pgrst, 'reload schema';
