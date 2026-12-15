-- EET epic, phase 2: register on-the-spot payments with the Financial
-- Administration (EET 2.0, from 1 January 2027).
--
-- eet_settings holds one workspace's taxpayer identifiers and a pointer to its
-- cash-register certificate in Vault. When a payment row is written with a
-- contact method (cash, card, QR) in CZK and EET is on, a trigger freezes the
-- sale into eet_messages. The eet-send Edge Function claims, signs and sends
-- those rows and records the confirmation code (POK) or the error.
--
-- A sale is identified by eic|jednotka|pokl|porad_cis|dat_trzby|celk_trzba,
-- so each message keeps those values for every resend.

create type public.eet_environment as enum ('playground', 'production');

create type public.eet_message_status as enum (
  'pending',
  'processing',
  'confirmed',
  'rejected'
);

create table public.eet_settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  enabled boolean not null default false,
  environment public.eet_environment not null default 'playground',
  eic text not null check (eic ~ '^CZ[0-9]{8,10}$'),
  unit_id integer not null check (unit_id between 1 and 999999999),
  register_id text not null default 'chvilio'
    check (register_id ~ '^[0-9a-zA-Z.,:;/#_ -]{1,20}$'),
  certificate_secret_id uuid,
  certificate_eic text,
  certificate_not_after timestamptz,
  next_receipt_number bigint not null default 1 check (next_receipt_number > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint eet_settings_enabled_needs_certificate
    check (not enabled or certificate_secret_id is not null)
);

alter table public.eet_settings enable row level security;
revoke all on public.eet_settings from public, anon, authenticated;

create table public.eet_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  payment_id uuid not null unique references public.appointment_payments(id) on delete cascade,
  environment public.eet_environment not null,
  eic text not null,
  unit_id integer not null,
  register_id text not null,
  receipt_number text not null,
  sale_at timestamptz not null,
  amount numeric(10, 2) not null check (amount <> 0),
  status public.eet_message_status not null default 'pending',
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  processing_at timestamptz,
  first_sent_at timestamptz,
  last_message_uuid uuid,
  pok text,
  confirmed_at timestamptz,
  error_code integer,
  error_message text,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (environment, eic, unit_id, register_id, receipt_number)
);

create index eet_messages_due_idx
  on public.eet_messages (available_at)
  where status in ('pending', 'processing');
create index eet_messages_workspace_created_idx
  on public.eet_messages (workspace_id, created_at);

alter table public.eet_messages enable row level security;
revoke all on public.eet_messages from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enqueue: one message per contact payment (and per cancellation of one).
-- ---------------------------------------------------------------------------
create function private.queue_eet_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.eet_settings%rowtype;
begin
  if new.method not in ('cash', 'card', 'qr') or new.currency <> 'CZK' then
    return null;
  end if;

  -- A cancellation is registered only when its payment was.
  if new.voids_payment_id is not null and not exists (
    select 1 from public.eet_messages m where m.payment_id = new.voids_payment_id
  ) then
    return null;
  end if;

  update public.eet_settings s
     set next_receipt_number = s.next_receipt_number + 1,
         updated_at = now()
   where s.workspace_id = new.workspace_id
     and s.enabled
  returning * into v_settings;
  if not found then
    return null;
  end if;

  insert into public.eet_messages (
    workspace_id, payment_id, environment, eic, unit_id, register_id,
    receipt_number, sale_at, amount
  )
  values (
    new.workspace_id, new.id, v_settings.environment, v_settings.eic,
    v_settings.unit_id, v_settings.register_id,
    (v_settings.next_receipt_number - 1)::text, new.paid_at, new.amount
  );
  return null;
end;
$$;

revoke all on function private.queue_eet_message()
  from public, anon, authenticated, service_role;

create trigger appointment_payments_queue_eet
  after insert on public.appointment_payments
  for each row execute function private.queue_eet_message();

-- ---------------------------------------------------------------------------
-- Worker invocation: cron every minute plus a statement trigger on insert.
-- Both are no-ops without the Vault secrets eet_worker_url/eet_worker_token.
-- ---------------------------------------------------------------------------
create function private.call_eet_worker()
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
      select 1 from public.eet_messages m
       where (m.status = 'pending' and m.available_at <= now())
          or (m.status = 'processing' and m.processing_at < now() - interval '2 minutes')
    ) then
      return;
    end if;

    select s.decrypted_secret into v_url
      from vault.decrypted_secrets s where s.name = 'eet_worker_url';
    select s.decrypted_secret into v_token
      from vault.decrypted_secrets s where s.name = 'eet_worker_token';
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
    raise warning 'eet worker call failed: %', sqlerrm;
  end;
end;
$$;

revoke all on function private.call_eet_worker()
  from public, anon, authenticated, service_role;

create function private.notify_eet_worker()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.call_eet_worker();
  return null;
end;
$$;

revoke all on function private.notify_eet_worker()
  from public, anon, authenticated, service_role;

create trigger eet_messages_notify_worker
  after insert on public.eet_messages
  for each statement execute function private.notify_eet_worker();

select cron.schedule(
  'eet-worker',
  '* * * * *',
  $$select private.call_eet_worker()$$
);

-- ---------------------------------------------------------------------------
-- Worker RPCs (service role only).
-- ---------------------------------------------------------------------------
create function public.verify_eet_worker_token(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expected text;
begin
  select s.decrypted_secret into v_expected
    from vault.decrypted_secrets s
   where s.name = 'eet_worker_token';
  if v_expected is null or length(v_expected) < 32 or p_token is null then
    return false;
  end if;
  return pg_catalog.sha256(convert_to(p_token, 'UTF8'))
       = pg_catalog.sha256(convert_to(v_expected, 'UTF8'));
end;
$$;

-- Messages stay retryable: the law requires every sale to be registered, so a
-- temporary outage only spaces the attempts out (up to one hour apart).
create function public.claim_eet_messages(p_batch_size integer default 20)
returns table (id uuid, attempts integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_batch_size < 1 or p_batch_size > 100 then
    raise exception 'Invalid EET batch size';
  end if;

  return query
  with next_messages as (
    select m.id
      from public.eet_messages m
     where (m.status = 'pending' and m.available_at <= now())
        or (m.status = 'processing' and m.processing_at < now() - interval '2 minutes')
     order by m.sale_at, m.created_at
     for update skip locked
     limit p_batch_size
  ), claimed as (
    update public.eet_messages m
       set status = 'processing',
           attempts = m.attempts + 1,
           processing_at = now()
      from next_messages n
     where m.id = n.id
     returning m.id, m.attempts
  )
  select c.id, c.attempts from claimed c;
end;
$$;

-- The frozen sale plus the certificate it is signed with.
create function public.prepare_eet_message(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message public.eet_messages%rowtype;
  v_secret_id uuid;
  v_certificate jsonb;
begin
  select * into v_message
    from public.eet_messages m
   where m.id = p_id and m.status = 'processing';
  if not found then
    return null;
  end if;

  select s.certificate_secret_id into v_secret_id
    from public.eet_settings s
   where s.workspace_id = v_message.workspace_id;
  select s.decrypted_secret::jsonb into v_certificate
    from vault.decrypted_secrets s
   where s.id = v_secret_id;

  return jsonb_build_object(
    'id', v_message.id,
    'attempts', v_message.attempts,
    'environment', v_message.environment,
    'eic', v_message.eic,
    'unitId', v_message.unit_id,
    'registerId', v_message.register_id,
    'receiptNumber', v_message.receipt_number,
    'saleAt', v_message.sale_at,
    'amount', v_message.amount,
    'firstSent', v_message.first_sent_at is null,
    'certificate', v_certificate
  );
end;
$$;

-- p_outcome: confirmed (POK received), retry (temporary failure),
-- rejected (EET refused the message; it needs a fix, not a resend).
create function public.finish_eet_message(
  p_id uuid,
  p_attempt integer,
  p_outcome text,
  p_message_uuid uuid,
  p_pok text default null,
  p_error_code integer default null,
  p_error_message text default null,
  p_warnings jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempts integer;
begin
  if p_outcome not in ('confirmed', 'retry', 'rejected') then
    raise exception 'Invalid EET outcome';
  end if;

  select m.attempts into v_attempts
    from public.eet_messages m
   where m.id = p_id and m.status = 'processing'
   for update;
  -- A stale worker whose claim expired must not overwrite a newer attempt.
  if not found or v_attempts <> p_attempt then
    return;
  end if;

  update public.eet_messages m
     set status = case p_outcome
                    when 'confirmed' then 'confirmed'::public.eet_message_status
                    when 'rejected' then 'rejected'::public.eet_message_status
                    else 'pending'::public.eet_message_status
                  end,
         processing_at = null,
         first_sent_at = coalesce(m.first_sent_at, case when p_message_uuid is null then null else now() end),
         last_message_uuid = coalesce(p_message_uuid, m.last_message_uuid),
         pok = case when p_outcome = 'confirmed' then p_pok else m.pok end,
         confirmed_at = case when p_outcome = 'confirmed' then now() else m.confirmed_at end,
         error_code = case when p_outcome = 'confirmed' then null else p_error_code end,
         error_message = case when p_outcome = 'confirmed' then null else left(p_error_message, 500) end,
         warnings = coalesce(p_warnings, '[]'::jsonb),
         available_at = case
                          when p_outcome = 'retry'
                            then now() + least(interval '1 hour', interval '30 seconds' * power(2, least(v_attempts, 7)))
                          else m.available_at
                        end
   where m.id = p_id;
end;
$$;

revoke all on function public.verify_eet_worker_token(text) from public, anon, authenticated;
revoke all on function public.claim_eet_messages(integer) from public, anon, authenticated;
revoke all on function public.prepare_eet_message(uuid) from public, anon, authenticated;
revoke all on function public.finish_eet_message(uuid, integer, text, uuid, text, integer, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.verify_eet_worker_token(text) to service_role;
grant execute on function public.claim_eet_messages(integer) to service_role;
grant execute on function public.prepare_eet_message(uuid) to service_role;
grant execute on function public.finish_eet_message(uuid, integer, text, uuid, text, integer, text, jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- Certificate storage (service role; the Edge Function checks the master and
-- opens the .p12 before calling this). The .p12 and its password live only in
-- Vault; the settings row keeps a pointer and what the master may see.
-- ---------------------------------------------------------------------------
create function public.store_eet_certificate(
  p_workspace_id uuid,
  p_certificate jsonb,
  p_certificate_eic text,
  p_not_after timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old uuid;
  v_new uuid;
begin
  if p_certificate is null
     or jsonb_typeof(p_certificate -> 'p12') <> 'string'
     or jsonb_typeof(p_certificate -> 'password') <> 'string' then
    raise exception 'Invalid EET certificate payload';
  end if;

  select s.certificate_secret_id into v_old
    from public.eet_settings s
   where s.workspace_id = p_workspace_id
   for update;
  if not found then
    raise exception 'EET settings not found' using errcode = 'P0002';
  end if;

  v_new := vault.create_secret(
    p_certificate::text,
    'eet_certificate_' || p_workspace_id::text || '_' || gen_random_uuid()::text,
    'EET cash-register certificate'
  );

  update public.eet_settings s
     set certificate_secret_id = v_new,
         certificate_eic = p_certificate_eic,
         certificate_not_after = p_not_after,
         updated_at = now()
   where s.workspace_id = p_workspace_id;

  if v_old is not null then
    delete from vault.secrets v where v.id = v_old;
  end if;
end;
$$;

-- Deleting a workspace (or its EET settings) removes its certificate too.
create function private.delete_eet_certificate_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.certificate_secret_id is not null then
    delete from vault.secrets v where v.id = old.certificate_secret_id;
  end if;
  return null;
end;
$$;

revoke all on function private.delete_eet_certificate_secret()
  from public, anon, authenticated, service_role;

create trigger eet_settings_delete_certificate_secret
  after delete on public.eet_settings
  for each row execute function private.delete_eet_certificate_secret();

revoke all on function public.store_eet_certificate(uuid, jsonb, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.store_eet_certificate(uuid, jsonb, text, timestamptz)
  to service_role;

-- ---------------------------------------------------------------------------
-- Master RPCs.
-- ---------------------------------------------------------------------------
create function private.eet_settings_json(p public.eet_settings)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', p.enabled,
    'environment', p.environment,
    'eic', p.eic,
    'unitId', p.unit_id,
    'registerId', p.register_id,
    'hasCertificate', p.certificate_secret_id is not null,
    'certificateEic', p.certificate_eic,
    'certificateNotAfter', p.certificate_not_after
  );
$$;

revoke all on function private.eet_settings_json(public.eet_settings)
  from public, anon;

create function public.get_master_eet_settings(p_workspace_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.eet_settings%rowtype;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  select * into v_settings
    from public.eet_settings s
   where s.workspace_id = p_workspace_id;
  if not found then
    return null;
  end if;
  return private.eet_settings_json(v_settings);
end;
$$;

-- Saves identifiers and the on/off switch. Turning EET on needs a stored
-- certificate whose EIČ matches.
create function public.save_master_eet_settings(
  p_workspace_id uuid,
  p_eic text,
  p_unit_id integer,
  p_enabled boolean,
  p_environment public.eet_environment default 'production'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.eet_settings%rowtype;
  v_eic text := upper(btrim(p_eic));
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if v_eic is null or v_eic !~ '^CZ[0-9]{8,10}$' then
    raise exception 'Invalid EET taxpayer id';
  end if;
  if p_unit_id is null or p_unit_id < 1 or p_unit_id > 999999999 then
    raise exception 'Invalid EET unit id';
  end if;

  insert into public.eet_settings as s (workspace_id, eic, unit_id, environment)
  values (p_workspace_id, v_eic, p_unit_id, coalesce(p_environment, 'production'))
  on conflict (workspace_id) do update
     set eic = excluded.eic,
         unit_id = excluded.unit_id,
         environment = excluded.environment,
         updated_at = now()
  returning * into v_settings;

  if coalesce(p_enabled, false) then
    if v_settings.certificate_secret_id is null then
      raise exception 'EET certificate is required';
    end if;
    if v_settings.certificate_eic is distinct from v_settings.eic then
      raise exception 'EET certificate belongs to another taxpayer';
    end if;
    if v_settings.certificate_not_after <= now() then
      raise exception 'EET certificate has expired';
    end if;
  end if;

  update public.eet_settings s
     set enabled = coalesce(p_enabled, false),
         updated_at = now()
   where s.workspace_id = p_workspace_id
  returning * into v_settings;

  return private.eet_settings_json(v_settings);
end;
$$;

revoke all on function public.get_master_eet_settings(uuid) from public, anon;
grant execute on function public.get_master_eet_settings(uuid) to authenticated;
revoke all on function public.save_master_eet_settings(uuid, text, integer, boolean, public.eet_environment)
  from public, anon;
grant execute on function public.save_master_eet_settings(uuid, text, integer, boolean, public.eet_environment)
  to authenticated;

-- Payments now carry their EET state for the visit details.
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
