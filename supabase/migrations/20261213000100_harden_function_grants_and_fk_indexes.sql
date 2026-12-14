-- Harden EXECUTE grants on public-schema functions and add covering indexes
-- for foreign keys flagged by the Supabase performance advisor.
--
-- Supabase grants EXECUTE on new functions to anon and authenticated through
-- default privileges, so every master-only SECURITY DEFINER RPC was callable
-- by unauthenticated visitors (each guards itself with auth.uid(), but the
-- endpoint should not be reachable at all). Only the public booking surface
-- stays callable by anon.

do $$
declare
  fn record;
  anon_allowlist text[] := array[
    'get_public_booking_context',
    'get_public_available_slots',
    'get_public_available_slots_for_services',
    'create_public_booking',
    'create_public_booking_with_services',
    'get_customer_appointment',
    'update_customer_appointment',
    -- PostgREST db-pre-request hook; evaluated for every request role.
    'check_public_booking_request'
  ];
begin
  for fn in
    select p.oid::regprocedure as sig,
           p.proname,
           p.prorettype = 'trigger'::regtype as is_trigger
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and p.prosecdef
      -- Skip functions owned by extensions (e.g. btree_gist).
      and not exists (
        select 1 from pg_depend d
        where d.objid = p.oid and d.deptype = 'e'
      )
  loop
    if fn.proname <> all (anon_allowlist) then
      execute format('revoke execute on function %s from public, anon', fn.sig);
    end if;

    -- Trigger functions run with the trigger owner's rights; nobody needs
    -- to call them through the API.
    if fn.is_trigger then
      execute format(
        'revoke execute on function %s from public, anon, authenticated', fn.sig
      );
    end if;
  end loop;
end
$$;

-- Non-SECURITY DEFINER trigger functions are not reachable via the API either.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.set_appointment_occupied_range()
  from public, anon, authenticated;
revoke execute on function public.prevent_service_workspace_change()
  from public, anon, authenticated;

-- Functions created by later migrations must opt in to anon explicitly.
alter default privileges for role postgres in schema public
  revoke execute on functions from anon;
alter default privileges for role postgres
  revoke execute on functions from public;

-- Covering indexes for foreign keys the advisor reports as unindexed.
create index if not exists appointments_customer_id_idx
  on public.appointments (customer_id);
create index if not exists appointments_appointment_series_id_idx
  on public.appointments (appointment_series_id);
create index if not exists appointment_services_appointment_workspace_idx
  on public.appointment_services (appointment_id, workspace_id);
create index if not exists appointment_services_service_id_idx
  on public.appointment_services (service_id);
create index if not exists waiting_list_entries_customer_id_idx
  on public.waiting_list_entries (customer_id);
create index if not exists appointment_series_workspace_id_idx
  on public.appointment_series (workspace_id);
create index if not exists notification_jobs_appointment_id_idx
  on public.notification_jobs (appointment_id);
