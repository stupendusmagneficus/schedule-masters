-- A master can place a booking on a time that is already taken or outside the
-- schedule after an explicit "move anyway" confirmation (owner feedback 18.12:
-- overlapping bookings are a valid case, as in Altegio). Such a booking is
-- marked overlap_allowed: the no-overlap constraint and the schedule trigger
-- skip it, while every other pair of bookings still cannot overlap. Free-slot
-- calculation still treats it as busy, so online clients never get its time.
-- Moving it normally to a free time clears the mark.

alter table public.appointments
  add column overlap_allowed boolean not null default false;

comment on column public.appointments.overlap_allowed is
  'Master confirmed this time although it overlaps other bookings or lies outside the schedule.';

alter table public.appointments drop constraint appointments_no_overlap;
alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (
    workspace_id with =,
    occupied_range with &&
  )
  where (status in ('pending', 'confirmed') and not overlap_allowed);

create or replace function public.validate_appointment_date_override()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_timezone text;
  v_work_date date;
  v_override public.availability_date_overrides%rowtype;
  v_has_override boolean := false;
  v_start timestamptz;
  v_end timestamptz;
begin
  if new.status not in ('pending', 'confirmed') then
    return new;
  end if;

  -- The master confirmed this time although it is taken or outside the
  -- schedule (reschedule_master_appointment with p_allow_overlap).
  if new.overlap_allowed then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.status in ('pending', 'confirmed')
      and new.workspace_id = old.workspace_id
      and new.service_id is not distinct from old.service_id
      and new.starts_at = old.starts_at
      and new.ends_at = old.ends_at
      and new.buffer_before_minutes_snapshot = old.buffer_before_minutes_snapshot
      and new.buffer_after_minutes_snapshot = old.buffer_after_minutes_snapshot then
      return new;
    end if;
  end if;

  select w.timezone into v_timezone
    from public.workspaces w
   where w.id = new.workspace_id
     and w.status = 'active';
  if v_timezone is null then
    return new;
  end if;

  v_work_date := (new.starts_at at time zone v_timezone)::date;
  perform pg_advisory_xact_lock(
    hashtextextended(new.workspace_id::text || ':' || v_work_date::text, 0)
  );

  if exists (
    select 1 from public.availability_exceptions ae
     where ae.workspace_id = new.workspace_id
       and ae.kind = 'blocked'
       and ae.starts_at < upper(new.occupied_range)
       and ae.ends_at > lower(new.occupied_range)
  ) then
    raise exception 'Selected time overlaps a personal availability block';
  end if;

  select * into v_override
    from public.availability_date_overrides o
   where o.workspace_id = new.workspace_id
     and o.work_date = v_work_date;
  if found then
    v_has_override := true;
    if v_override.override_kind = 'closed' then
      raise exception 'Selected time is outside the master schedule for this date';
    end if;
    v_start := (v_work_date + v_override.start_local_time) at time zone v_timezone;
    v_end := (v_work_date + v_override.end_local_time) at time zone v_timezone;
    if not (new.occupied_range <@ tstzrange(v_start, v_end, '[)')) then
      raise exception 'Selected time is outside the master schedule for this date';
    end if;
  end if;

  if v_has_override
    and tg_op = 'INSERT'
    and new.source = 'public_booking'
    and new.service_id is not null
    and not exists (
      select 1 from private.calculate_available_slots(
        new.workspace_id, new.service_id, v_work_date
      ) slots
       where slots.starts_at = new.starts_at
         and slots.ends_at = new.ends_at
    ) then
    raise exception 'Selected time is no longer available';
  end if;
  return new;
end;
$function$

;

drop function public.reschedule_master_appointment(uuid, uuid, timestamptz);

create function public.reschedule_master_appointment(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_starts_at timestamptz,
  p_allow_overlap boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_timezone text;
  v_duration interval;
  v_is_free boolean;
begin
  v_appointment := private.lock_reschedulable_appointment(
    p_workspace_id, p_appointment_id
  );
  v_duration := v_appointment.ends_at - v_appointment.starts_at;

  if p_starts_at is null then
    raise exception 'Selected time is required';
  end if;

  if p_starts_at is distinct from v_appointment.starts_at then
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

    -- Keep the booked duration snapshot even if the catalog changed later.
    update public.appointments
       set starts_at = p_starts_at,
           ends_at = p_starts_at + v_duration,
           overlap_allowed = not v_is_free
     where id = v_appointment.id
    returning * into v_appointment;

    insert into public.appointment_events (
      appointment_id, from_status, to_status, event_type, created_by
    )
    values (
      v_appointment.id, v_appointment.status, v_appointment.status,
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

revoke all on function public.reschedule_master_appointment(uuid, uuid, timestamptz, boolean)
  from public, anon;
grant execute on function public.reschedule_master_appointment(uuid, uuid, timestamptz, boolean)
  to authenticated;
