-- Master push notifications about new booking requests (design:
-- docs/superpowers/specs/2026-12-11-master-push-notifications-design.md).
-- Additive, forward-only. Delivery stays inert until the Vault secrets
-- master_push_worker_url / master_push_worker_token exist and the Edge Function
-- has MASTER_PUSH_ENABLED=true.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Devices: Expo push tokens of signed-in masters. No direct table access.
-- ---------------------------------------------------------------------------
create table public.master_push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null unique
    check (
      expo_push_token ~ '^ExponentPushToken\[[A-Za-z0-9_-]{10,}\]$'
      or expo_push_token ~ '^ExpoPushToken\[[A-Za-z0-9_-]{10,}\]$'
    ),
  platform text not null check (platform in ('ios', 'android')),
  app_version text check (app_version is null or length(app_version) <= 50),
  created_at timestamptz not null default now(),
  last_registered_at timestamptz not null default now(),
  disabled_at timestamptz,
  disabled_reason text check (disabled_reason is null or disabled_reason in (
    'DeviceNotRegistered', 'device_limit'
  ))
);

create index master_push_devices_user_active_idx
  on public.master_push_devices (user_id, last_registered_at desc)
  where disabled_at is null;

alter table public.master_push_devices enable row level security;
revoke all on public.master_push_devices from public, anon, authenticated, service_role;

create function public.register_master_push_device(
  p_token text,
  p_platform text,
  p_app_version text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_token text := trim(p_token);
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if v_token is null
    or (
      v_token !~ '^ExponentPushToken\[[A-Za-z0-9_-]{10,}\]$'
      and v_token !~ '^ExpoPushToken\[[A-Za-z0-9_-]{10,}\]$'
    ) then
    raise exception 'Invalid push token';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'Unsupported push platform';
  end if;

  -- A phone that switches accounts re-assigns the same token to the new user.
  insert into public.master_push_devices (user_id, expo_push_token, platform, app_version)
  values (v_user_id, v_token, p_platform, left(nullif(trim(p_app_version), ''), 50))
  on conflict (expo_push_token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        app_version = excluded.app_version,
        last_registered_at = now(),
        disabled_at = null,
        disabled_reason = null;

  -- Keep at most 10 active devices per user; the oldest registrations go.
  update public.master_push_devices d
     set disabled_at = now(), disabled_reason = 'device_limit'
   where d.id in (
     select x.id
       from public.master_push_devices x
      where x.user_id = v_user_id and x.disabled_at is null
      order by x.last_registered_at desc, x.created_at desc, x.id
      offset 10
   );
end;
$$;

create function public.unregister_master_push_device(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  delete from public.master_push_devices
   where expo_push_token = trim(p_token) and user_id = auth.uid();
end;
$$;

revoke all on function public.register_master_push_device(text, text, text) from public, anon;
revoke all on function public.unregister_master_push_device(text) from public, anon;
grant execute on function public.register_master_push_device(text, text, text) to authenticated;
grant execute on function public.unregister_master_push_device(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Outbox
-- ---------------------------------------------------------------------------
create table public.master_push_outbox (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  event text not null check (event in ('new_request', 'customer_cancelled', 'customer_confirmed')),
  event_key text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'superseded', 'no_devices')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  processing_at timestamptz,
  created_at timestamptz not null default now(),
  finalized_at timestamptz,
  last_error text check (last_error is null or last_error in (
    'provider_unavailable', 'provider_rejected', 'invalid_response', 'device_not_registered'
  )),
  ticket_count integer not null default 0 check (ticket_count >= 0)
);

create index master_push_outbox_due_idx
  on public.master_push_outbox (available_at)
  where status = 'pending';
create index master_push_outbox_processing_idx
  on public.master_push_outbox (processing_at)
  where status = 'processing';
create index master_push_outbox_appointment_idx
  on public.master_push_outbox (appointment_id);
create index master_push_outbox_workspace_idx
  on public.master_push_outbox (workspace_id);

alter table public.master_push_outbox enable row level security;
revoke all on public.master_push_outbox from public, anon, authenticated;
grant all on public.master_push_outbox to service_role;

-- ---------------------------------------------------------------------------
-- Queue trigger (separate from the email trigger). It must never fail a booking.
-- ---------------------------------------------------------------------------
create function private.queue_master_push()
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

create trigger appointment_events_queue_master_push
  after insert on public.appointment_events
  for each row execute function private.queue_master_push();

revoke all on function private.queue_master_push() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Worker invocation: cron every minute plus a statement trigger on insert.
-- Both are no-ops without the Vault secrets and never raise.
-- ---------------------------------------------------------------------------
create function private.call_master_push_worker()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_token text;
begin
  begin
    if not exists (
      select 1 from public.master_push_outbox o
       where (o.status = 'pending' and o.available_at <= now())
          or (o.status = 'processing' and o.processing_at < now() - interval '5 minutes')
    ) then
      return;
    end if;

    select s.decrypted_secret into v_url
      from vault.decrypted_secrets s where s.name = 'master_push_worker_url';
    select s.decrypted_secret into v_token
      from vault.decrypted_secrets s where s.name = 'master_push_worker_token';
    if nullif(v_url, '') is null or nullif(v_token, '') is null then
      return;
    end if;

    perform net.http_post(
      url := v_url,
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'apikey', v_token,
        'authorization', 'Bearer ' || v_token
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 10000
    );
  exception when others then
    raise warning 'master push worker call failed: %', sqlerrm;
  end;
end;
$$;

create function private.notify_master_push_worker()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.call_master_push_worker();
  return null;
end;
$$;

create trigger master_push_outbox_notify_worker
  after insert on public.master_push_outbox
  for each statement execute function private.notify_master_push_worker();

revoke all on function private.call_master_push_worker() from public, anon, authenticated, service_role;
revoke all on function private.notify_master_push_worker() from public, anon, authenticated, service_role;

-- Re-running this migration updates the same named job.
select cron.schedule(
  'chvilio-master-push',
  '* * * * *',
  'select private.call_master_push_worker()'
);

-- ---------------------------------------------------------------------------
-- Service-role RPCs: claim / prepare / finish
-- ---------------------------------------------------------------------------
create function public.claim_master_push_jobs(p_batch_size integer default 50)
returns table (id uuid, attempts integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_batch_size < 1 or p_batch_size > 100 then
    raise exception 'Invalid master push batch size';
  end if;

  delete from public.master_push_outbox o
   where o.status in ('sent', 'failed', 'superseded', 'no_devices')
     and o.finalized_at < now() - interval '30 days';

  update public.master_push_outbox o
     set status = 'failed', processing_at = null, finalized_at = now(),
         last_error = 'provider_unavailable'
   where o.status = 'processing'
     and o.processing_at < now() - interval '5 minutes'
     and o.attempts >= 4;

  return query
  with next_jobs as (
    select j.id
      from public.master_push_outbox j
     where (
       (j.status = 'pending' and j.available_at <= now())
       or (j.status = 'processing' and j.processing_at < now() - interval '5 minutes')
     )
       and j.attempts < 4
     order by j.created_at
     for update skip locked
     limit p_batch_size
  ), claimed as (
    update public.master_push_outbox o
       set status = 'processing',
           attempts = o.attempts + 1,
           processing_at = now(),
           last_error = null
      from next_jobs n
     where o.id = n.id
     returning o.id, o.attempts
  )
  select c.id, c.attempts from claimed c;
end;
$$;

create function public.prepare_master_push(p_id uuid, p_attempt integer default null)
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

create function public.finish_master_push(
  p_id uuid,
  p_attempt integer,
  p_success boolean,
  p_retryable boolean default false,
  p_error text default null,
  p_invalid_tokens text[] default '{}',
  p_ticket_count integer default 0
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.master_push_outbox%rowtype;
  v_status text;
  v_error text;
begin
  select * into v_job from public.master_push_outbox where id = p_id for update;
  if v_job.id is null
    or v_job.status <> 'processing'
    or p_attempt is null
    or v_job.attempts <> p_attempt then
    return 'stale_claim';
  end if;

  if cardinality(coalesce(p_invalid_tokens, '{}')) > 0 then
    update public.master_push_devices d
       set disabled_at = now(), disabled_reason = 'DeviceNotRegistered'
     where d.expo_push_token = any (p_invalid_tokens) and d.disabled_at is null;
  end if;

  v_error := case
    when p_error in ('provider_unavailable', 'provider_rejected', 'invalid_response', 'device_not_registered')
      then p_error
    else null
  end;
  v_status := case
    when p_success then 'sent'
    when p_retryable and v_job.attempts < 4 then 'pending'
    else 'failed'
  end;

  update public.master_push_outbox
     set status = v_status,
         processing_at = null,
         finalized_at = case when v_status = 'pending' then null else now() end,
         available_at = case
           when v_status = 'pending' then now() + make_interval(mins => case v_job.attempts when 1 then 1 when 2 then 5 else 15 end)
           else available_at
         end,
         ticket_count = case when v_status = 'sent' then greatest(coalesce(p_ticket_count, 0), 0) else ticket_count end,
         last_error = case when v_status = 'sent' then null else v_error end
   where id = p_id;

  return v_status;
end;
$$;

revoke all on function public.claim_master_push_jobs(integer) from public, anon, authenticated;
revoke all on function public.prepare_master_push(uuid, integer) from public, anon, authenticated;
revoke all on function public.finish_master_push(uuid, integer, boolean, boolean, text, text[], integer) from public, anon, authenticated;
grant execute on function public.claim_master_push_jobs(integer) to service_role;
grant execute on function public.prepare_master_push(uuid, integer) to service_role;
grant execute on function public.finish_master_push(uuid, integer, boolean, boolean, text, text[], integer) to service_role;
