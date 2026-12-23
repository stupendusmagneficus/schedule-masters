-- A visit is closed only together with its payment (owner decision 23.12):
-- settling a confirmed visit that has started also completes it, in the same
-- transaction, so it can never stay completed with the money forgotten.
-- Installed app versions complete first and settle after; that still works.
create or replace function public.settle_master_appointment(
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
  if p_amount is null or p_amount < 0 then
    raise exception 'Invalid appointment payment amount';
  end if;
  if v_appointment.status = 'confirmed' then
    if v_appointment.starts_at > now() then
      raise exception 'Appointment has not started yet';
    end if;
    perform public.set_appointment_status(v_appointment.id, 'completed');
  elsif v_appointment.status <> 'completed' then
    raise exception 'Payment can only be recorded for completed appointments';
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

notify pgrst, 'reload schema';
