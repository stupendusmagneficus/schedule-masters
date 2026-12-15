-- EET epic, phase 1: a ledger of payments per appointment instead of a single
-- number. Each accepted payment is one row with its method and the moment it
-- was received; a cancellation is a negative row that points at the payment it
-- voids. appointments.paid_amount stays as the running total so every existing
-- screen, report and older app build keeps working.
--
-- EET 2.0 records only "contact" payments (cash, card terminal, QR paid on the
-- spot). A later transfer is not recorded; 'unspecified' marks amounts typed
-- by older app builds or present before this migration.

create type public.payment_method as enum (
  'cash',
  'card',
  'qr',
  'transfer',
  'unspecified'
);

create table public.appointment_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  appointment_id uuid not null,
  amount numeric(10, 2) not null check (amount <> 0),
  currency char(3) not null,
  method public.payment_method not null,
  paid_at timestamptz not null default now(),
  voids_payment_id uuid unique references public.appointment_payments(id),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (appointment_id, workspace_id)
    references public.appointments(id, workspace_id) on delete cascade,
  constraint appointment_payments_void_is_negative
    check (voids_payment_id is null or amount < 0)
);

create index appointment_payments_appointment_idx
  on public.appointment_payments (appointment_id, paid_at);
create index appointment_payments_workspace_paid_at_idx
  on public.appointment_payments (workspace_id, paid_at);
create index appointment_payments_created_by_idx
  on public.appointment_payments (created_by);

alter table public.appointment_payments enable row level security;
revoke all on public.appointment_payments from public, anon, authenticated;

-- Existing collected amounts become one opening row each.
insert into public.appointment_payments (
  workspace_id, appointment_id, amount, currency, method, paid_at
)
select a.workspace_id,
       a.id,
       a.paid_amount,
       a.currency_snapshot,
       'unspecified',
       coalesce(a.completed_at, a.ends_at)
  from public.appointments a
 where a.paid_amount > 0;

-- Recomputes appointments.paid_amount from the ledger. Callers hold the row lock.
create function private.sync_appointment_paid_amount(p_appointment_id uuid)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total numeric(10, 2);
begin
  select coalesce(sum(p.amount), 0)
    into v_total
    from public.appointment_payments p
   where p.appointment_id = p_appointment_id;

  update public.appointments a
     set paid_amount = v_total
   where a.id = p_appointment_id;
  return v_total;
end;
$$;

revoke all on function private.sync_appointment_paid_amount(uuid)
  from public, anon, authenticated;

create function private.appointment_payment_json(p public.appointment_payments)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'appointmentId', p.appointment_id,
    'amount', p.amount,
    'currency', p.currency,
    'method', p.method,
    'paidAt', p.paid_at,
    'voidsPaymentId', p.voids_payment_id
  );
$$;

revoke all on function private.appointment_payment_json(public.appointment_payments)
  from public, anon;

-- Accepts a payment for a completed appointment. The collected total may
-- exceed the price (extra work, a tip), as paid_amount already allows.
create function public.record_master_appointment_payment(
  p_appointment_id uuid,
  p_amount numeric,
  p_method public.payment_method
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_payment public.appointment_payments%rowtype;
  v_total numeric(10, 2);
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
  if v_appointment.status <> 'completed' then
    raise exception 'Payment can only be recorded for completed appointments';
  end if;
  if p_method is null or p_method = 'unspecified' then
    raise exception 'Payment method is required';
  end if;
  if p_amount is null
     or p_amount <= 0
     or p_amount <> round(p_amount, 2)
     or v_appointment.paid_amount + p_amount > 99999999.99 then
    raise exception 'Invalid appointment payment amount';
  end if;

  insert into public.appointment_payments (
    workspace_id, appointment_id, amount, currency, method, created_by
  )
  values (
    v_appointment.workspace_id, v_appointment.id, p_amount,
    v_appointment.currency_snapshot, p_method, auth.uid()
  )
  returning * into v_payment;

  v_total := private.sync_appointment_paid_amount(v_appointment.id);

  return jsonb_build_object(
    'payment', private.appointment_payment_json(v_payment),
    'paidAmount', v_total
  );
end;
$$;

revoke all on function public.record_master_appointment_payment(uuid, numeric, public.payment_method)
  from public, anon;
grant execute on function public.record_master_appointment_payment(uuid, numeric, public.payment_method)
  to authenticated;

-- Cancels one accepted payment with a negative row of the same method.
create function public.void_master_appointment_payment(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_original public.appointment_payments%rowtype;
  v_void public.appointment_payments%rowtype;
  v_total numeric(10, 2);
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_original
    from public.appointment_payments p
   where p.id = p_payment_id;
  if not found then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if not public.is_workspace_member(v_original.workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  perform 1 from public.appointments a
   where a.id = v_original.appointment_id
   for update;

  if v_original.amount < 0 then
    raise exception 'A cancellation cannot be cancelled';
  end if;
  if exists (
    select 1 from public.appointment_payments p
     where p.voids_payment_id = v_original.id
  ) then
    raise exception 'Payment is already cancelled';
  end if;

  insert into public.appointment_payments (
    workspace_id, appointment_id, amount, currency, method,
    voids_payment_id, created_by
  )
  values (
    v_original.workspace_id, v_original.appointment_id, -v_original.amount,
    v_original.currency, v_original.method, v_original.id, auth.uid()
  )
  returning * into v_void;

  v_total := private.sync_appointment_paid_amount(v_original.appointment_id);

  return jsonb_build_object(
    'payment', private.appointment_payment_json(v_void),
    'paidAmount', v_total
  );
end;
$$;

revoke all on function public.void_master_appointment_payment(uuid)
  from public, anon;
grant execute on function public.void_master_appointment_payment(uuid)
  to authenticated;

create function public.list_master_appointment_payments(p_appointment_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_workspace_id uuid;
begin
  select a.workspace_id into v_workspace_id
    from public.appointments a
   where a.id = p_appointment_id;
  if not found then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;
  if not public.is_workspace_member(v_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(private.appointment_payment_json(p) order by p.paid_at, p.created_at)
      from public.appointment_payments p
     where p.appointment_id = p_appointment_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_master_appointment_payments(uuid)
  from public, anon;
grant execute on function public.list_master_appointment_payments(uuid)
  to authenticated;

-- Older app builds still send a total. Store the difference as an
-- 'unspecified' row so the ledger and paid_amount stay equal.
create or replace function public.set_master_appointment_paid_amount(
  p_appointment_id uuid,
  p_paid_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_delta numeric(10, 2);
begin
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
  if v_appointment.status <> 'completed' then
    raise exception 'Payment can only be recorded for completed appointments';
  end if;
  if p_paid_amount is null
     or p_paid_amount < 0
     or p_paid_amount > 99999999.99
     or p_paid_amount <> round(p_paid_amount, 2) then
    raise exception 'Invalid appointment payment amount';
  end if;

  v_delta := p_paid_amount - v_appointment.paid_amount;
  if v_delta <> 0 then
    insert into public.appointment_payments (
      workspace_id, appointment_id, amount, currency, method, created_by
    )
    values (
      v_appointment.workspace_id, v_appointment.id, v_delta,
      v_appointment.currency_snapshot, 'unspecified', auth.uid()
    );
    perform private.sync_appointment_paid_amount(v_appointment.id);
  end if;

  return jsonb_build_object('id', p_appointment_id, 'paid_amount', p_paid_amount);
end;
$$;
