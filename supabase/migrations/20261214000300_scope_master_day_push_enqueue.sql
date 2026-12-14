-- Optional workspace scope for enqueue_master_day_pushes. The scheduler still
-- calls it without arguments (every workspace); tests pass their own
-- workspace so a simulated moment never queues pushes for other fixtures.
-- Body otherwise identical to 20261214000200.

drop function public.enqueue_master_day_pushes(timestamptz);

create function public.enqueue_master_day_pushes(
  p_now timestamptz default now(),
  p_workspace_id uuid default null
)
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
  for v_ws in
    select w.id, w.timezone
      from public.workspaces w
     where p_workspace_id is null or w.id = p_workspace_id
  loop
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

revoke all on function public.enqueue_master_day_pushes(timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.enqueue_master_day_pushes(timestamptz, uuid) to service_role;
