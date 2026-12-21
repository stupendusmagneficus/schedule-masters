-- A master can work in more than one place, such as a main salon and a
-- second salon on the side (owner feedback 21.12). Places are optional
-- labels: a name and one of five colours. A booking may name a place; the
-- calendar shows the place colour on the card. Nothing else depends on it.

create table public.workspace_locations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  color text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspace_locations_workspace_id_id_key unique (workspace_id, id),
  constraint workspace_locations_name_length
    check (name = btrim(name) and length(name) between 1 and 60),
  constraint workspace_locations_color_check
    check (color in ('green', 'blue', 'raspberry', 'orange', 'teal'))
);

create index workspace_locations_workspace_created_idx
  on public.workspace_locations (workspace_id, created_at);

create trigger workspace_locations_set_updated_at
  before update on public.workspace_locations
  for each row execute function public.set_updated_at();

-- A short list is all a master needs; the cap keeps the picker usable.
create function private.limit_workspace_locations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.workspaces w where w.id = new.workspace_id for update;
  if (select count(*) from public.workspace_locations l
       where l.workspace_id = new.workspace_id) >= 10 then
    raise exception 'A workspace can have at most 10 places';
  end if;
  return new;
end;
$$;

revoke all on function private.limit_workspace_locations()
  from public, anon, authenticated;

create trigger workspace_locations_limit
  before insert on public.workspace_locations
  for each row execute function private.limit_workspace_locations();

alter table public.workspace_locations enable row level security;

revoke all on public.workspace_locations from public, anon, authenticated;
grant select, insert, update, delete on public.workspace_locations to authenticated;

create policy workspace_locations_member_access on public.workspace_locations
  for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- Deleting a place keeps its bookings and only clears their label.
alter table public.appointments
  add column location_id uuid,
  add constraint appointments_location_same_workspace_fkey
    foreign key (workspace_id, location_id)
    references public.workspace_locations (workspace_id, id)
    on delete set null (location_id);

create index appointments_workspace_location_idx
  on public.appointments (workspace_id, location_id)
  where location_id is not null;

-- Sets or clears the place of one or more bookings of the workspace, e.g.
-- right after a booking or a recurring series is created.
create function public.set_master_appointments_location(
  p_workspace_id uuid,
  p_appointment_ids uuid[],
  p_location_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_appointment_ids is null or cardinality(p_appointment_ids) = 0 then
    return 0;
  end if;
  if cardinality(p_appointment_ids) > 200 then
    raise exception 'Too many appointments';
  end if;
  if p_location_id is not null and not exists (
    select 1 from public.workspace_locations l
     where l.id = p_location_id and l.workspace_id = p_workspace_id
  ) then
    raise exception 'Place not found' using errcode = 'P0002';
  end if;

  update public.appointments a
     set location_id = p_location_id
   where a.workspace_id = p_workspace_id
     and a.id = any (p_appointment_ids)
     and a.location_id is distinct from p_location_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.set_master_appointments_location(uuid, uuid[], uuid)
  from public, anon;
grant execute on function public.set_master_appointments_location(uuid, uuid[], uuid)
  to authenticated;

-- The calendar list gains the place; the other columns are unchanged.
drop function public.list_master_appointments(uuid, date, date);
create function public.list_master_appointments(
  p_workspace_id uuid,
  p_from_date date,
  p_to_date date
)
returns table (
  id uuid,
  customer_id uuid,
  customer_name text,
  service_name text,
  duration_minutes integer,
  price_amount numeric,
  paid_amount numeric,
  currency text,
  starts_at timestamptz,
  ends_at timestamptz,
  occupied_starts_at timestamptz,
  occupied_ends_at timestamptz,
  status public.appointment_status,
  source public.appointment_source,
  is_new_customer boolean,
  is_returning_customer boolean,
  master_note text,
  appointment_series_id uuid,
  list_price_amount numeric,
  discount_percent smallint,
  location_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_month_start timestamptz;
begin
  if not public.is_workspace_member(p_workspace_id) then
    raise exception 'Workspace access denied' using errcode = '42501';
  end if;
  if p_from_date is null or p_to_date is null or p_to_date < p_from_date then
    raise exception 'Invalid appointment date range';
  end if;
  select workspace.timezone into v_timezone
    from public.workspaces workspace where workspace.id = p_workspace_id;
  v_month_start := date_trunc('month', p_from_date::timestamp) at time zone v_timezone;
  return query
  select appointment.id,
         appointment.customer_id,
         customer.name,
         appointment.service_name_snapshot,
         appointment.duration_minutes_snapshot,
         appointment.price_amount_snapshot,
         appointment.paid_amount,
         appointment.currency_snapshot::text,
         appointment.starts_at,
         appointment.ends_at,
         lower(appointment.occupied_range),
         upper(appointment.occupied_range),
         appointment.status,
         appointment.source,
         (appointment.status = 'completed' and not exists (
           select 1 from public.appointments prior
            where prior.workspace_id = appointment.workspace_id
              and prior.customer_id = appointment.customer_id
              and prior.status = 'completed'
              and prior.starts_at < v_month_start
         )),
         (appointment.status = 'completed' and exists (
           select 1 from public.appointments prior
            where prior.workspace_id = appointment.workspace_id
              and prior.customer_id = appointment.customer_id
              and prior.status = 'completed'
              and prior.starts_at < v_month_start
         )),
         appointment.master_note,
         appointment.appointment_series_id,
         appointment.list_price_amount_snapshot,
         appointment.discount_percent,
         appointment.location_id
    from public.appointments appointment
    join public.customers customer on customer.id = appointment.customer_id
   where appointment.workspace_id = p_workspace_id
     and appointment.starts_at < ((p_to_date + 1)::timestamp at time zone v_timezone)
     and appointment.ends_at > (p_from_date::timestamp at time zone v_timezone)
   order by appointment.starts_at;
end;
$$;

revoke all on function public.list_master_appointments(uuid, date, date)
  from public, anon;
grant execute on function public.list_master_appointments(uuid, date, date)
  to authenticated;
