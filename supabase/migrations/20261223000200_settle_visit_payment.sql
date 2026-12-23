-- Closing a visit in one step (owner feedback 23.12): the discount and the
-- payment are saved together, a visit can be closed for 0, and a payment below
-- the price never leaves a debt: the difference becomes a discount.

-- What the app needs to show after a payment change.
create function private.appointment_settlement_json(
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
    'priceAmount', a.price_amount_snapshot,
    'listPriceAmount',
      coalesce(a.list_price_amount_snapshot, a.price_amount_snapshot),
    'discountPercent', a.discount_percent
  )
    from public.appointments a
   where a.id = p_appointment_id;
$$;
revoke all on function private.appointment_settlement_json(uuid, jsonb)
  from public, anon, authenticated;

-- The given discount replaces the visit's discount; none removes it. Amount 0
-- records no payment and needs no method.
create function public.settle_master_appointment(
  p_appointment_id uuid,
  p_amount numeric,
  p_method public.payment_method default null,
  p_discount_percent integer default null,
  p_discount_amount numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_payment jsonb;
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
  if p_amount is null or p_amount < 0 then
    raise exception 'Invalid appointment payment amount';
  end if;

  perform public.set_master_appointment_discount(
    v_appointment.workspace_id, v_appointment.id,
    p_discount_percent, p_discount_amount
  );
  if p_amount > 0 then
    v_payment := public.record_master_appointment_payment(
      v_appointment.id, p_amount, p_method
    ) -> 'payment';
  end if;

  select * into v_appointment
    from public.appointments a
   where a.id = p_appointment_id;
  if v_appointment.paid_amount < v_appointment.price_amount_snapshot then
    perform public.set_master_appointment_discount(
      v_appointment.workspace_id, v_appointment.id, null,
      v_appointment.list_price_amount_snapshot - v_appointment.paid_amount
    );
  end if;

  return private.appointment_settlement_json(p_appointment_id, v_payment);
end;
$$;
revoke all on function public.settle_master_appointment(
  uuid, numeric, public.payment_method, integer, numeric
) from public, anon;
grant execute on function public.settle_master_appointment(
  uuid, numeric, public.payment_method, integer, numeric
) to authenticated;

-- Cancels a payment for the closing screen. A discount given as an amount on a
-- visit paid exactly in full came from that payment (a mistyped 130 instead of
-- 1300), so the price before discount comes back. A percent stays.
create function public.unsettle_master_appointment_payment(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_appointment public.appointments%rowtype;
  v_payment jsonb;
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

  v_payment := public.void_master_appointment_payment(p_payment_id) -> 'payment';
  if v_appointment.discount_percent is null
     and v_appointment.list_price_amount_snapshot
       > v_appointment.price_amount_snapshot
     and v_appointment.paid_amount = v_appointment.price_amount_snapshot
     and v_appointment.status = 'completed' then
    perform public.set_master_appointment_discount(
      v_appointment.workspace_id, v_appointment.id
    );
  end if;

  return private.appointment_settlement_json(v_appointment.id, v_payment);
end;
$$;
revoke all on function public.unsettle_master_appointment_payment(uuid)
  from public, anon;
grant execute on function public.unsettle_master_appointment_payment(uuid)
  to authenticated;

notify pgrst, 'reload schema';
