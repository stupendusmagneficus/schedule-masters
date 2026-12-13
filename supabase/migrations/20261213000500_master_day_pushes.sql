-- Two scheduled master pushes built on the master push outbox:
--   morning_summary  07:30 workspace-local: today's appointments
--   close_day        20:00 workspace-local (or 30 min after the last visit
--                    ends, never later than 23:30): visits still 'confirmed'
-- Appointment statuses are NEVER changed here; the master closes visits by hand.
-- Each master can switch each push off (master_push_preferences, default on).

-- ---------------------------------------------------------------------------
-- Preferences: one row per workspace member, created on first change.
-- ---------------------------------------------------------------------------
create table public.master_push_preferences (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  morning_summary_enabled boolean not null default true,
  close_day_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

alter table public.master_push_preferences enable row level security;
revoke all on public.master_push_preferences from public, anon, authenticated, service_role;

create function public.get_master_push_preferences(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_row public.master_push_preferences%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  select * into v_row
    from public.master_push_preferences
   where workspace_id = p_workspace_id and user_id = auth.uid();
  return jsonb_build_object(
    'morningSummary', coalesce(v_row.morning_summary_enabled, true),
    'closeDay', coalesce(v_row.close_day_enabled, true)
  );
end;
$$;

-- A null argument leaves that switch unchanged.
create function public.set_master_push_preferences(
  p_workspace_id uuid,
  p_morning_summary boolean default null,
  p_close_day boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.master_push_preferences%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  insert into public.master_push_preferences as p
    (workspace_id, user_id, morning_summary_enabled, close_day_enabled)
  values (
    p_workspace_id, auth.uid(),
    coalesce(p_morning_summary, true), coalesce(p_close_day, true)
  )
  on conflict (workspace_id, user_id) do update
    set morning_summary_enabled = coalesce(p_morning_summary, p.morning_summary_enabled),
        close_day_enabled = coalesce(p_close_day, p.close_day_enabled),
        updated_at = now()
  returning * into v_row;
  return jsonb_build_object(
    'morningSummary', v_row.morning_summary_enabled,
    'closeDay', v_row.close_day_enabled
  );
end;
$$;

revoke all on function public.get_master_push_preferences(uuid) from public, anon;
revoke all on function public.set_master_push_preferences(uuid, boolean, boolean) from public, anon;
grant execute on function public.get_master_push_preferences(uuid) to authenticated;
grant execute on function public.set_master_push_preferences(uuid, boolean, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Outbox: day pushes belong to a workspace and a local date, not an appointment.
-- ---------------------------------------------------------------------------
alter table public.master_push_outbox alter column appointment_id drop not null;
alter table public.master_push_outbox add column local_date date;
alter table public.master_push_outbox drop constraint master_push_outbox_event_check;
alter table public.master_push_outbox add constraint master_push_outbox_event_check
  check (event in (
    'new_request', 'new_confirmed_booking', 'customer_cancelled',
    'customer_confirmed', 'morning_summary', 'close_day'
  ));
alter table public.master_push_outbox add constraint master_push_outbox_subject_check
  check (
    (event in ('morning_summary', 'close_day')
      and appointment_id is null and local_date is not null)
    or (event in ('new_request', 'new_confirmed_booking', 'customer_cancelled', 'customer_confirmed')
      and appointment_id is not null)
  );

-- ---------------------------------------------------------------------------
-- Owner of a workspace (the push recipient) with locale and active tokens.
-- ---------------------------------------------------------------------------
create function private.master_push_recipient(p_workspace_id uuid)
returns table (user_id uuid, locale text, tokens text[])
language sql
stable
security definer
set search_path = ''
as $$
  select o.user_id,
         o.locale,
         coalesce(
           (select array_agg(d.expo_push_token order by d.last_registered_at desc)
              from public.master_push_devices d
             where d.user_id = o.user_id and d.disabled_at is null),
           '{}'
         )
    from (
      select m.user_id,
             case when u.raw_user_meta_data->>'locale' in ('en', 'cz', 'sk', 'ru', 'uk')
               then u.raw_user_meta_data->>'locale' else 'en' end as locale
        from public.workspace_members m
        join auth.users u on u.id = m.user_id
       where m.workspace_id = p_workspace_id and m.role = 'owner'
       order by m.created_at, m.user_id
       limit 1
    ) o;
$$;

revoke all on function private.master_push_recipient(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Day facts in workspace-local time (DST safe: bounds come from local dates).
-- ---------------------------------------------------------------------------
create function private.master_day_facts(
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
     and a.starts_at >= p_local_date::timestamp at time zone p_timezone
     and a.starts_at < (p_local_date + 1)::timestamp at time zone p_timezone;
$$;

revoke all on function private.master_day_facts(uuid, text, date, timestamptz) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enqueue (cron every 15 minutes). Exactly once per workspace, local date and
-- kind (event_key). Never late: morning only 07:30-11:00, close-day only
-- before local midnight. p_now exists so tests can pick the moment.
-- ---------------------------------------------------------------------------
create function public.enqueue_master_day_pushes(p_now timestamptz default now())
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
  v_threshold timestamptz;
  v_inserted integer;
  v_total integer := 0;
begin
  for v_ws in select w.id, w.timezone from public.workspaces w loop
    begin
      v_local_now := p_now at time zone v_ws.timezone;
      v_date := v_local_now::date;

      -- Cheap exit: nothing is due outside 07:30-11:00 and 20:00-24:00 local.
      if not (v_local_now::time >= time '07:30' and v_local_now::time < time '11:00')
        and v_local_now::time < time '19:00' then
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
    exception when others then
      raise warning 'master day push enqueue failed for %: %', v_ws.id, sqlerrm;
    end;
  end loop;
  return v_total;
end;
$$;

revoke all on function public.enqueue_master_day_pushes(timestamptz) from public, anon, authenticated;
grant execute on function public.enqueue_master_day_pushes(timestamptz) to service_role;

-- Re-running this migration updates the same named job.
select cron.schedule(
  'chvilio-master-day-pushes',
  '*/15 * * * *',
  'select public.enqueue_master_day_pushes()'
);

-- ---------------------------------------------------------------------------
-- prepare_master_push: same contract, now also settles day pushes. The new
-- p_now (default now()) lets tests pick the moment; the worker never sends it.
-- ---------------------------------------------------------------------------
drop function public.prepare_master_push(uuid, integer);

create function public.prepare_master_push(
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

revoke all on function public.prepare_master_push(uuid, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.prepare_master_push(uuid, integer, timestamptz) to service_role;
