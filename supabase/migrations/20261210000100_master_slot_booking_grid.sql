-- Masters still book on a quarter-hour grid, but the app shows the online
-- booking start interval first and reveals the remaining quarter-hour times
-- on demand. These additive functions return the same quarter-hour slots as
-- the existing master RPCs plus a flag for times that clients can also pick
-- online. Existing functions stay unchanged for older app builds.

create function public.get_master_slot_options_for_services(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_date date
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz,
  on_booking_grid boolean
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
  with grid as materialized (
    select distinct online.starts_at
      from private.calculate_available_slots_for_services(
        p_workspace_id, p_service_ids, p_date, null
      ) online
  )
  select slots.starts_at,
         slots.ends_at,
         grid.starts_at is not null
    from private.calculate_available_slots_for_services(
      p_workspace_id, p_service_ids, p_date, 15
    ) slots
    left join grid on grid.starts_at = slots.starts_at
   order by slots.starts_at;
end;
$$;

create function public.get_master_reschedule_slot_options(
  p_workspace_id uuid,
  p_appointment_id uuid,
  p_date date
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz,
  on_booking_grid boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_service_ids uuid[];
begin
  v_appointment := private.lock_reschedulable_appointment(
    p_workspace_id, p_appointment_id
  );
  perform set_config('app.reschedule_appointment_id', v_appointment.id::text, true);
  v_service_ids := private.appointment_service_ids(v_appointment.id);

  return query
  with grid as materialized (
    select distinct online.starts_at
      from private.calculate_available_slots_for_services(
        p_workspace_id, v_service_ids, p_date, null
      ) online
  )
  select slots.starts_at,
         slots.ends_at,
         grid.starts_at is not null
    from private.calculate_available_slots_for_services(
      p_workspace_id, v_service_ids, p_date, 15
    ) slots
    left join grid on grid.starts_at = slots.starts_at
   order by slots.starts_at;
end;
$$;

revoke all on function public.get_master_slot_options_for_services(
  uuid, uuid[], date
) from public, anon;
grant execute on function public.get_master_slot_options_for_services(
  uuid, uuid[], date
) to authenticated;

revoke all on function public.get_master_reschedule_slot_options(
  uuid, uuid, date
) from public, anon;
grant execute on function public.get_master_reschedule_slot_options(
  uuid, uuid, date
) to authenticated;
