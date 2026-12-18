-- A master can give a discount on an existing visit, typically when the
-- client pays (owner feedback 18.12: a "Discount" field next to "Received").
-- The discount is a percent or an amount in the visit currency. The list
-- price (before any discount) stays in list_price_amount_snapshot and the
-- final price in price_amount_snapshot, as for discounts set at booking.
-- Service lines keep their own prices. A percent is kept in discount_percent;
-- an amount leaves it empty and shows as list minus final.

create function public.set_master_appointment_discount(
  p_workspace_id uuid,
  p_appointment_id uuid,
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
  v_list numeric(10, 2);
  v_final numeric(10, 2);
  v_percent smallint;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_discount_percent is not null and p_discount_amount is not null then
    raise exception 'Give a discount as a percent or as an amount, not both';
  end if;
  if p_discount_percent is not null and p_discount_percent not between 0 and 100 then
    raise exception 'Discount must be between 0 and 100';
  end if;
  if p_discount_amount is not null
     and (p_discount_amount < 0 or p_discount_amount <> round(p_discount_amount, 2)) then
    raise exception 'Discount amount must be positive with at most 2 decimals';
  end if;

  select * into v_appointment
    from public.appointments a
   where a.id = p_appointment_id
     and a.workspace_id = p_workspace_id
   for update;
  if v_appointment.id is null then
    raise exception 'Appointment not found' using errcode = 'P0002';
  end if;
  if v_appointment.status in ('cancelled_by_master', 'cancelled_by_customer') then
    raise exception 'A cancelled appointment cannot get a discount';
  end if;

  v_list := coalesce(
    v_appointment.list_price_amount_snapshot,
    v_appointment.price_amount_snapshot
  );
  if p_discount_amount is not null and p_discount_amount > v_list then
    raise exception 'Discount cannot exceed the price';
  end if;

  v_percent := nullif(p_discount_percent, 0)::smallint;
  v_final := case
    when v_percent is not null then round(v_list * (100 - v_percent) / 100, 2)
    when p_discount_amount is not null then v_list - p_discount_amount
    else v_list
  end;

  update public.appointments
     set price_amount_snapshot = v_final,
         list_price_amount_snapshot = v_list,
         discount_percent = v_percent
   where id = v_appointment.id
  returning * into v_appointment;

  return jsonb_build_object(
    'id', v_appointment.id,
    'priceAmount', v_appointment.price_amount_snapshot,
    'listPriceAmount', v_appointment.list_price_amount_snapshot,
    'discountPercent', v_appointment.discount_percent
  );
end;
$$;

revoke all on function public.set_master_appointment_discount(uuid, uuid, integer, numeric)
  from public, anon;
grant execute on function public.set_master_appointment_discount(uuid, uuid, integer, numeric)
  to authenticated;
