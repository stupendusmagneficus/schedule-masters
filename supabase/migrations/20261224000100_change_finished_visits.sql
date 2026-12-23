-- A finished visit can be moved, cancelled and deleted (owner feedback 23.12:
-- a booking made for the wrong time stayed in the calendar forever).
--
-- Money rules:
--   * moving a finished visit to another past time keeps its payment;
--   * moving it to a future time makes it upcoming again, so an accepted
--     payment has to be cancelled first; the master confirms that;
--   * cancelling or deleting a visit cancels its payments.
-- A payment is always cancelled by a negative ledger row, which also registers
-- the cancellation in EET when the payment itself was registered there.

-- A deleted visit leaves its payments in the ledger without a visit: the sale
-- and its cancellation must still reach EET. They now belong to the workspace.
alter table public.appointment_payments
  alter column appointment_id drop not null,
  add constraint appointment_payments_workspace_id_fkey
    foreign key (workspace_id) references public.workspaces(id)
    on delete cascade;

comment on column public.appointment_payments.appointment_id is
  'Null when the master deleted the visit; its payments net to zero.';

-- Cancels every payment of a visit. The caller checks access and holds the
-- row lock. Totals typed in old app builds have no payment to point at and are
-- balanced with one 'unspecified' row.
create function private.void_appointment_payments(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.appointment_payments (
    workspace_id, appointment_id, amount, currency, method,
    voids_payment_id, created_by
  )
  select p.workspace_id, p.appointment_id, -p.amount, p.currency, p.method,
         p.id, auth.uid()
    from public.appointment_payments p
   where p.appointment_id = p_appointment_id
     and p.amount > 0
     and p.method <> 'unspecified'
     and not exists (
       select 1 from public.appointment_payments v
        where v.voids_payment_id = p.id
     );

  insert into public.appointment_payments (
    workspace_id, appointment_id, amount, currency, method, created_by
  )
  select p.workspace_id, p.appointment_id, -sum(p.amount), p.currency,
         'unspecified', auth.uid()
    from public.appointment_payments p
   where p.appointment_id = p_appointment_id
   group by p.workspace_id, p.appointment_id, p.currency
  having sum(p.amount) <> 0;

  perform private.sync_appointment_paid_amount(p_appointment_id);
end;
$$;

revoke all on function private.void_appointment_payments(uuid)
  from public, anon, authenticated;

create or replace function private.lock_reschedulable_appointment(
  p_workspace_id uuid,
  p_appointment_id uuid
)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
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
    raise exception 'Appointment not found';
  end if;
  if v_appointment.status in ('cancelled_by_customer', 'cancelled_by_master') then
    raise exception 'Cancelled appointments cannot be rescheduled';
  end if;
  return v_appointment;
end;
$$;

drop function public.reschedule_master_appointment(
  uuid, uuid, timestamptz, boolean
);

create function public.reschedule_master_appointment(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_starts_at timestamptz,
  p_allow_overlap boolean default false,
  p_cancel_payment boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_previous_status public.appointment_status;
  v_timezone text;
  v_duration interval;
  v_is_free boolean;
  v_reopens boolean;
begin
  v_appointment := private.lock_reschedulable_appointment(
    p_workspace_id, p_appointment_id
  );
  v_previous_status := v_appointment.status;
  v_duration := v_appointment.ends_at - v_appointment.starts_at;

  if p_starts_at is null then
    raise exception 'Selected time is required';
  end if;

  if p_starts_at is distinct from v_appointment.starts_at then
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
          15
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
$$;

revoke all on function public.reschedule_master_appointment(
  uuid, uuid, timestamptz, boolean, boolean
) from public, anon;
grant execute on function public.reschedule_master_appointment(
  uuid, uuid, timestamptz, boolean, boolean
) to authenticated;

-- Same as before, plus: a finished visit can be cancelled.
create or replace function public.set_appointment_status(
  p_appointment_id uuid,
  p_status public.appointment_status,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_appointment public.appointments%rowtype;
  v_event_type public.appointment_event_type;
  v_notification_status text;
begin
  select * into v_appointment
  from public.appointments
  where id = p_appointment_id
    and public.is_workspace_member(workspace_id)
  for update;

  if v_appointment.id is null then
    raise exception 'Appointment not found';
  end if;

  if v_appointment.status <> p_status then
    if not (
      (v_appointment.status = 'pending' and p_status in ('confirmed', 'cancelled_by_master'))
      or (v_appointment.status = 'confirmed' and p_status in (
        'cancelled_by_master', 'completed', 'no_show'
      ))
      or (v_appointment.status in ('completed', 'no_show')
        and p_status = 'cancelled_by_master')
    ) then
      raise exception 'Invalid appointment status transition';
    end if;

    if v_appointment.status = 'completed' then
      perform private.void_appointment_payments(v_appointment.id);
    end if;

    v_event_type := (case
      when p_status in ('cancelled_by_customer', 'cancelled_by_master') then 'cancelled'
      when p_status = 'completed' then 'completed'
      when p_status = 'no_show' then 'no_show'
      when p_status = 'confirmed' then 'confirmed'
      else 'created'
    end)::public.appointment_event_type;

    update public.appointments
    set status = p_status,
        cancellation_reason = case
          when p_status in ('cancelled_by_customer', 'cancelled_by_master')
            then nullif(trim(p_reason), '')
          else cancellation_reason
        end,
        confirmed_at = case when p_status = 'confirmed' then coalesce(confirmed_at, now()) else confirmed_at end,
        cancelled_at = case when p_status in ('cancelled_by_customer', 'cancelled_by_master') then now() else cancelled_at end,
        completed_at = case when p_status = 'completed' then now() else completed_at end
    where id = v_appointment.id;

    if v_appointment.status = 'pending'
      and v_appointment.source = 'public_booking'
      and p_status in ('confirmed', 'cancelled_by_master') then
      insert into public.booking_decision_email_outbox (
        workspace_id, appointment_id, decision, recipient, locale,
        workspace_name, service_name, starts_at, timezone
      )
      select
        v_appointment.workspace_id,
        v_appointment.id,
        case when p_status = 'confirmed' then 'accepted' else 'declined' end,
        lower(trim(c.email)),
        v_appointment.customer_locale,
        w.name,
        v_appointment.service_name_snapshot,
        v_appointment.starts_at,
        w.timezone
      from public.customers c
      join public.workspaces w on w.id = v_appointment.workspace_id
      where c.id = v_appointment.customer_id
        and c.workspace_id = v_appointment.workspace_id
        and nullif(trim(c.email), '') is not null
      on conflict (appointment_id, decision) do nothing;
    end if;

    insert into public.appointment_events (
      appointment_id, from_status, to_status, event_type, reason, created_by
    )
    values (
      v_appointment.id,
      v_appointment.status,
      p_status,
      v_event_type,
      nullif(trim(p_reason), ''),
      auth.uid()
    );
  end if;

  if v_appointment.source = 'public_booking'
    and p_status in ('confirmed', 'cancelled_by_master') then
    select e.status into v_notification_status
    from public.booking_decision_email_outbox e
    where e.appointment_id = v_appointment.id
      and e.decision = case when p_status = 'confirmed' then 'accepted' else 'declined' end;
  end if;

  return jsonb_build_object(
    'id', v_appointment.id,
    'status', p_status,
    'notificationStatus', v_notification_status
  );
end;
$$;

create or replace function private.queue_appointment_event_emails()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_appointment public.appointments%rowtype;
  v_recipient text;
begin
  -- Cancelling a finished visit corrects the master's records: the client was
  -- already there, or did not come, and gets no email.
  if new.event_type = 'cancelled'
     and new.from_status in ('completed', 'no_show') then
    return new;
  end if;
  select * into v_appointment from public.appointments where id = new.appointment_id;
  if new.event_type = 'created' and v_appointment.source = 'public_booking' and v_appointment.status = 'pending' then
    select lower(trim(c.email)) into v_recipient from public.customers c
     where c.id = v_appointment.customer_id and c.workspace_id = v_appointment.workspace_id;
    perform pg_advisory_xact_lock(hashtextextended('request-receipt:' || coalesce(v_recipient, ''), 0));
    if (
      select count(*) from public.booking_decision_email_outbox e
       where e.decision = 'request_received'
         and e.recipient = v_recipient
         and e.created_at > now() - interval '24 hours'
    ) < 3 then
      perform private.enqueue_appointment_email(v_appointment, 'request_received');
    end if;
    perform private.enqueue_appointment_email(v_appointment, 'master_request_received');
  elsif new.event_type = 'created' and v_appointment.status = 'confirmed' then
    perform private.enqueue_appointment_email(v_appointment, 'accepted');
  elsif new.event_type = 'confirmed' and new.from_status is distinct from new.to_status then
    if new.created_by is null then
      perform private.enqueue_appointment_email(v_appointment, 'customer_confirmed');
      perform private.enqueue_appointment_email(v_appointment, 'master_customer_confirmed');
    else perform private.enqueue_appointment_email(v_appointment, 'accepted'); end if;
  elsif new.event_type = 'cancelled' and new.from_status is distinct from new.to_status then
    if new.to_status = 'cancelled_by_customer' then
      perform private.enqueue_appointment_email(v_appointment, 'cancelled_by_customer');
      perform private.enqueue_appointment_email(v_appointment, 'master_customer_cancelled');
    elsif new.from_status = 'pending' and v_appointment.source = 'public_booking' then
      perform private.enqueue_appointment_email(v_appointment, 'declined');
    else perform private.enqueue_appointment_email(v_appointment, 'cancelled_by_master'); end if;
  end if;
  return new;
end;
$$;

-- Deletes a visit made by mistake, together with its history. Its payments are
-- cancelled first and stay in the ledger. A client who booked online and still
-- expects the visit must learn about it, so that booking is cancelled instead.
create function public.delete_master_appointment(
  p_workspace_id uuid,
  p_appointment_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  select * into v_appointment
    from public.appointments a
   where a.id = p_appointment_id
     and a.workspace_id = p_workspace_id
   for update;
  if not found then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;
  if v_appointment.source = 'public_booking'
     and v_appointment.status in ('pending', 'confirmed')
     and v_appointment.starts_at > now() then
    raise exception 'Cancel an upcoming online booking before deleting it';
  end if;

  perform private.void_appointment_payments(v_appointment.id);
  update public.appointment_payments
     set appointment_id = null
   where appointment_id = v_appointment.id;
  delete from public.appointments where id = v_appointment.id;
end;
$$;

revoke all on function public.delete_master_appointment(uuid, uuid)
  from public, anon;
grant execute on function public.delete_master_appointment(uuid, uuid)
  to authenticated;

notify pgrst, 'reload schema';
