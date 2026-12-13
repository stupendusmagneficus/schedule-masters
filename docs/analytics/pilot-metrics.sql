-- Chvilio weekly pilot metrics. Read-only, aggregates only: the result never
-- contains names, emails, phones, notes or any other customer data.
--
-- Run in the Supabase SQL editor. To report another week, replace the two
-- timestamps in `params` (window is week_start <= t < week_end).
--
-- Result: one row per figure -> (metric, dimension, value, unit).
with
params as (
  select
    now() - interval '7 days' as week_start,
    now() as week_end
),

-- 1. Appointments created in the window, by source.
created as (
  select a.id, a.source, a.workspace_id
  from public.appointments a, params p
  where a.created_at >= p.week_start and a.created_at < p.week_end
),

-- 2. Past visits: appointments that ended inside the window (and already
--    ended). Closed = the master recorded an outcome.
past as (
  select
    a.id,
    a.status in ('completed', 'no_show', 'cancelled_by_customer', 'cancelled_by_master') as closed
  from public.appointments a, params p
  where a.ends_at >= p.week_start
    and a.ends_at < least(p.week_end, now())
),

-- 3. Master decision on public requests created in the window: the first
--    pending -> confirmed / cancelled_by_master event. Customer cancellations
--    are not a master decision.
decisions as (
  select
    extract(epoch from (min(e.created_at) - a.created_at)) / 60.0 as minutes
  from public.appointments a
  join params p on a.created_at >= p.week_start and a.created_at < p.week_end
  join public.appointment_events e
    on e.appointment_id = a.id
   and e.from_status = 'pending'
   and e.to_status in ('confirmed', 'cancelled_by_master')
  where a.source = 'public_booking'
  group by a.id, a.created_at
),

-- 4. Master activity days: distinct local calendar days in the window with a
--    master-driven write (manual booking created, appointment updated, or a
--    status event with an acting user). Approximation: updated_at also moves
--    on system updates.
activity as (
  select a.workspace_id, (a.created_at at time zone w.timezone)::date as day
  from public.appointments a
  join public.workspaces w on w.id = a.workspace_id, params p
  where a.source = 'master_created'
    and a.created_at >= p.week_start and a.created_at < p.week_end
  union
  select a.workspace_id, (a.updated_at at time zone w.timezone)::date
  from public.appointments a
  join public.workspaces w on w.id = a.workspace_id, params p
  where a.updated_at >= p.week_start and a.updated_at < p.week_end
  union
  select a.workspace_id, (e.created_at at time zone w.timezone)::date
  from public.appointment_events e
  join public.appointments a on a.id = e.appointment_id
  join public.workspaces w on w.id = a.workspace_id, params p
  where e.created_by is not null
    and e.created_at >= p.week_start and e.created_at < p.week_end
),
active_days as (
  select workspace_id, count(distinct day) as days from activity group by workspace_id
),

-- 5. Activation: workspaces created in the window with a first appointment
--    on the same local calendar day.
new_ws as (
  select
    w.id,
    exists (
      select 1 from public.appointments a
      where a.workspace_id = w.id
        and (a.created_at at time zone w.timezone)::date
          = (w.created_at at time zone w.timezone)::date
    ) as activated
  from public.workspaces w, params p
  where w.created_at >= p.week_start and w.created_at < p.week_end
),

metrics as (
  select 10 as ord, 'appointments_created' as metric, source::text as dimension,
         count(*)::numeric as value, 'count' as unit
  from created group by source
  union all
  select 11, 'appointments_created', 'total', count(*), 'count' from created
  union all
  select 12, 'public_booking_share', 'all',
         round(100.0 * count(*) filter (where source = 'public_booking') / nullif(count(*), 0), 1), 'percent'
  from created
  union all
  select 20, 'past_visits', 'closed', count(*) filter (where closed), 'count' from past
  union all
  select 21, 'past_visits', 'still_pending_or_confirmed', count(*) filter (where not closed), 'count' from past
  union all
  select 22, 'closure_rate', 'all',
         round(100.0 * count(*) filter (where closed) / nullif(count(*), 0), 1), 'percent'
  from past
  union all
  select 30, 'public_requests_decided', 'all', count(*), 'count' from decisions
  union all
  select 31, 'median_response_minutes', 'all',
         round((percentile_cont(0.5) within group (order by minutes))::numeric, 1), 'minutes'
  from decisions
  union all
  select 40, 'active_masters', 'all', count(*), 'count' from active_days
  union all
  select 41, 'active_days_per_master', 'avg', round(avg(days), 1), 'days' from active_days
  union all
  select 42, 'active_days_per_master', 'median',
         round((percentile_cont(0.5) within group (order by days))::numeric, 1), 'days'
  from active_days
  union all
  select 50, 'new_workspaces', 'all', count(*), 'count' from new_ws
  union all
  select 51, 'new_workspaces', 'first_appointment_same_day', count(*) filter (where activated), 'count' from new_ws
  union all
  select 52, 'activation_rate', 'all',
         round(100.0 * count(*) filter (where activated) / nullif(count(*), 0), 1), 'percent'
  from new_ws
)
select metric, dimension, value, unit
from metrics
order by ord, dimension;
