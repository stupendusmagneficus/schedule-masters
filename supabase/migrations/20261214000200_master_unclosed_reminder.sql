-- Reminder about visits from past days that are still 'confirmed' (the master
-- forgot to mark them done / no-show / cancelled). The same-evening close-day
-- push covers today; this one catches what was left behind:
--   * looks at confirmed visits of the last 30 local days before today;
--   * fires when the oldest of them is at least 3 days old, between 10:00 and
--     20:00 workspace-local, at most once every 3 days while they remain;
--   * shares the master's "close the day" switch, never changes statuses.
-- The push payload keeps type 'close_day' with the oldest date, so builds that
-- already route close-day taps open that day without an app update.

alter table public.master_push_outbox drop constraint master_push_outbox_event_check;
alter table public.master_push_outbox add constraint master_push_outbox_event_check
  check (event in (
    'new_request', 'new_confirmed_booking', 'customer_cancelled',
    'customer_confirmed', 'morning_summary', 'close_day', 'unclosed_reminder'
  ));
alter table public.master_push_outbox drop constraint master_push_outbox_subject_check;
alter table public.master_push_outbox add constraint master_push_outbox_subject_check
  check (
    (event in ('morning_summary', 'close_day', 'unclosed_reminder')
      and appointment_id is null and local_date is not null)
    or (event in ('new_request', 'new_confirmed_booking', 'customer_cancelled', 'customer_confirmed')
      and appointment_id is not null)
  );

-- Tuning knobs, kept in one place.
create function private.master_unclosed_reminder_min_age_days()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;
create function private.master_unclosed_reminder_interval_days()
returns integer language sql immutable set search_path = '' as $$ select 3 $$;

-- Confirmed visits that started on the 30 local days before p_today.
create function private.master_unclosed_past_facts(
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
     and a.status = 'confirmed'
     and a.starts_at >= (p_today - 30)::timestamp at time zone p_timezone
     and a.starts_at < p_today::timestamp at time zone p_timezone;
$$;

revoke all on function private.master_unclosed_reminder_min_age_days() from public, anon, authenticated, service_role;
revoke all on function private.master_unclosed_reminder_interval_days() from public, anon, authenticated, service_role;
revoke all on function private.master_unclosed_past_facts(uuid, text, date) from public, anon, authenticated, service_role;

create or replace function public.enqueue_master_day_pushes(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws record;
  v_recipient record;
  v_prefs public.master_push_preferences%rowtype;
  v_local_now timestamp;
  v_date date;
  v_facts record;
  v_overdue record;
  v_threshold timestamptz;
  v_inserted integer;
  v_total integer := 0;
begin
  for v_ws in select w.id, w.timezone from public.workspaces w loop
    begin
      v_local_now := p_now at time zone v_ws.timezone;
      v_date := v_local_now::date;

      -- Cheap exit: nothing is due before 07:30 local.
      if v_local_now::time < time '07:30' then
        continue;
      end if;

      select * into v_recipient from private.master_push_recipient(v_ws.id);
      if v_recipient.user_id is null or cardinality(v_recipient.tokens) = 0 then
        continue;
      end if;
      select * into v_prefs
        from public.master_push_preferences p
       where p.workspace_id = v_ws.id and p.user_id = v_recipient.user_id;

      select * into v_facts
        from private.master_day_facts(v_ws.id, v_ws.timezone, v_date, p_now);

      if coalesce(v_prefs.morning_summary_enabled, true)
        and v_local_now::time >= time '07:30'
        and v_local_now::time < time '11:00'
        and (v_facts.confirmed_count > 0 or v_facts.pending_count > 0) then
        insert into public.master_push_outbox (workspace_id, event, local_date, event_key)
        values (v_ws.id, 'morning_summary', v_date,
                'day:' || v_ws.id::text || ':' || v_date::text || ':morning_summary')
        on conflict (event_key) do nothing;
        get diagnostics v_inserted = row_count;
        v_total := v_total + v_inserted;
      end if;

      if coalesce(v_prefs.close_day_enabled, true) and v_facts.unclosed_count > 0 then
        v_threshold := least(
          greatest(
            (v_date + time '20:00')::timestamp at time zone v_ws.timezone,
            coalesce(v_facts.last_ends_at, p_now) + interval '30 minutes'
          ),
          (v_date + time '23:30')::timestamp at time zone v_ws.timezone
        );
        if p_now >= v_threshold then
          insert into public.master_push_outbox (workspace_id, event, local_date, event_key)
          values (v_ws.id, 'close_day', v_date,
                  'day:' || v_ws.id::text || ':' || v_date::text || ':close_day')
          on conflict (event_key) do nothing;
          get diagnostics v_inserted = row_count;
          v_total := v_total + v_inserted;
        end if;
      end if;

      -- Visits from past days still 'confirmed' (shares the close-day switch).
      if coalesce(v_prefs.close_day_enabled, true)
        and v_local_now::time >= time '10:00'
        and v_local_now::time < time '20:00'
        and not exists (
          select 1 from public.master_push_outbox o
           where o.workspace_id = v_ws.id
             and o.event = 'unclosed_reminder'
             and o.status in ('pending', 'processing', 'sent')
             and o.local_date > v_date - private.master_unclosed_reminder_interval_days()
        ) then
        select * into v_overdue
          from private.master_unclosed_past_facts(v_ws.id, v_ws.timezone, v_date);
        if v_overdue.oldest_date is not null
          and v_overdue.oldest_date <= v_date - private.master_unclosed_reminder_min_age_days() then
          insert into public.master_push_outbox (workspace_id, event, local_date, event_key)
          values (v_ws.id, 'unclosed_reminder', v_date,
                  'day:' || v_ws.id::text || ':' || v_date::text || ':unclosed_reminder')
          on conflict (event_key) do nothing;
          get diagnostics v_inserted = row_count;
          v_total := v_total + v_inserted;
        end if;
      end if;
    exception when others then
      raise warning 'master day push enqueue failed for %: %', v_ws.id, sqlerrm;
    end;
  end loop;
  return v_total;
end;
$$;


create or replace function public.prepare_master_push(
  p_id uuid,
  p_attempt integer default null,
  p_now timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.master_push_outbox%rowtype;
  v_appointment public.appointments%rowtype;
  v_expected public.appointment_status;
  v_recipient record;
  v_prefs public.master_push_preferences%rowtype;
  v_timezone text;
  v_local_now timestamp;
  v_facts record;
  v_overdue record;
  v_customer_name text;
  v_settle text;
  v_badge integer;
begin
  select * into v_job from public.master_push_outbox where id = p_id for update;
  if v_job.id is null
    or v_job.status <> 'processing'
    or (p_attempt is not null and v_job.attempts <> p_attempt) then
    return jsonb_build_object('deliver', false);
  end if;

  select * into v_recipient from private.master_push_recipient(v_job.workspace_id);
  select w.timezone into v_timezone from public.workspaces w where w.id = v_job.workspace_id;

  v_badge := (
    select count(*)::integer
      from public.appointments a
     where a.workspace_id = v_job.workspace_id
       and a.status = 'pending'
       and a.source = 'public_booking'
       and a.starts_at > p_now
  );

  if v_job.event = 'unclosed_reminder' then
    v_local_now := p_now at time zone v_timezone;
    select * into v_overdue
      from private.master_unclosed_past_facts(v_job.workspace_id, v_timezone, v_job.local_date);
    select * into v_prefs
      from public.master_push_preferences p
     where p.workspace_id = v_job.workspace_id and p.user_id = v_recipient.user_id;

    -- Not on another day, not late in the evening, not once the master
    -- closed the old visits or switched the reminder off.
    if v_local_now::date <> v_job.local_date
      or v_local_now::time >= time '21:00'
      or not coalesce(v_prefs.close_day_enabled, true)
      or v_overdue.oldest_date is null
      or v_overdue.oldest_date > v_job.local_date - private.master_unclosed_reminder_min_age_days() then
      v_settle := 'superseded';
    elsif v_recipient.user_id is null or cardinality(v_recipient.tokens) = 0 then
      v_settle := 'no_devices';
    end if;
    if v_settle is not null then
      update public.master_push_outbox
         set status = v_settle, finalized_at = now(), processing_at = null
       where id = p_id;
      return jsonb_build_object('deliver', false);
    end if;

    return jsonb_build_object(
      'deliver', true,
      'event', v_job.event,
      'workspaceId', v_job.workspace_id,
      'localDate', v_job.local_date,
      'oldestDate', v_overdue.oldest_date,
      'tokens', to_jsonb(v_recipient.tokens),
      'locale', v_recipient.locale,
      'timezone', v_timezone,
      'unclosedCount', v_overdue.unclosed_count,
      'badge', v_badge
    );
  end if;

  if v_job.event in ('morning_summary', 'close_day') then
    v_local_now := p_now at time zone v_timezone;
    select * into v_facts
      from private.master_day_facts(v_job.workspace_id, v_timezone, v_job.local_date, p_now);
    select * into v_prefs
      from public.master_push_preferences p
     where p.workspace_id = v_job.workspace_id and p.user_id = v_recipient.user_id;

    -- Never late, never for a day that changed in the meantime.
    if v_local_now::date <> v_job.local_date
      or (v_job.event = 'morning_summary'
          and (v_local_now::time >= time '11:00'
               or not coalesce(v_prefs.morning_summary_enabled, true)
               or (v_facts.confirmed_count = 0 and v_facts.pending_count = 0)))
      or (v_job.event = 'close_day'
          and (not coalesce(v_prefs.close_day_enabled, true)
               or v_facts.unclosed_count = 0)) then
      v_settle := 'superseded';
    elsif v_recipient.user_id is null or cardinality(v_recipient.tokens) = 0 then
      v_settle := 'no_devices';
    end if;
    if v_settle is not null then
      update public.master_push_outbox
         set status = v_settle, finalized_at = now(), processing_at = null
       where id = p_id;
      return jsonb_build_object('deliver', false);
    end if;

    return jsonb_build_object(
      'deliver', true,
      'event', v_job.event,
      'workspaceId', v_job.workspace_id,
      'localDate', v_job.local_date,
      'tokens', to_jsonb(v_recipient.tokens),
      'locale', v_recipient.locale,
      'timezone', v_timezone,
      'confirmedCount', v_facts.confirmed_count,
      'pendingCount', v_facts.pending_count,
      'firstStartsAt', v_facts.first_starts_at,
      'unclosedCount', v_facts.unclosed_count,
      'badge', v_badge
    );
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
    or v_appointment.starts_at <= p_now
    or v_job.created_at < p_now - interval '6 hours' then
    update public.master_push_outbox
       set status = 'superseded', finalized_at = now(), processing_at = null
     where id = p_id;
    return jsonb_build_object('deliver', false);
  end if;

  if v_recipient.user_id is null or cardinality(v_recipient.tokens) = 0 then
    update public.master_push_outbox
       set status = 'no_devices', finalized_at = now(), processing_at = null
     where id = p_id;
    return jsonb_build_object('deliver', false);
  end if;

  select c.name into v_customer_name
    from public.customers c
   where c.id = v_appointment.customer_id and c.workspace_id = v_job.workspace_id;

  return jsonb_build_object(
    'deliver', true,
    'event', v_job.event,
    'appointmentId', v_appointment.id,
    'workspaceId', v_job.workspace_id,
    'tokens', to_jsonb(v_recipient.tokens),
    'locale', v_recipient.locale,
    'customerName', v_customer_name,
    'serviceName', v_appointment.service_name_snapshot,
    'startsAt', v_appointment.starts_at,
    'timezone', v_timezone,
    'badge', v_badge
  );
end;
$$;

