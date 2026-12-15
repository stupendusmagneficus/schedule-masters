-- Per-service online booking step. A master can show a one-hour service every
-- hour and a 30-minute service every half hour while the workspace keeps its
-- general step (for example 90 minutes) for the other services. Null keeps the
-- workspace step. When a client picks several services, the finest step among
-- them wins. Master quarter-hour slots (explicit override) are unchanged.

alter table public.services
  add column booking_interval_minutes integer
    constraint services_booking_interval_minutes_check check (
      booking_interval_minutes is null
      or (
        booking_interval_minutes between 5 and 420
        and booking_interval_minutes % 5 = 0
      )
    );

comment on column public.services.booking_interval_minutes is
  'Online booking start step for this service in minutes; null uses workspaces.booking_interval_minutes.';

create or replace function private.calculate_available_slots_for_services(
  p_workspace_id uuid,
  p_service_ids uuid[],
  p_date date,
  p_booking_interval_override integer
)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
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
     or p_date is null
     or cardinality(p_service_ids) <> cardinality(array(
       select distinct requested.service_id
         from unnest(p_service_ids) as requested(service_id)
     )) then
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
$$;

revoke all on function private.calculate_available_slots_for_services(
  uuid, uuid[], date, integer
) from public, anon, authenticated;

-- Owner decision (15.12.2026): existing services start with a step equal to
-- their duration, so a one-hour service is offered every hour. Durations that
-- are not a valid step (not a multiple of 5 or over 7 hours) keep the
-- workspace step.
update public.services
   set booking_interval_minutes = duration_minutes
 where booking_interval_minutes is null
   and duration_minutes between 5 and 420
   and duration_minutes % 5 = 0;
