-- The database scheduler authenticates to send-master-push-notifications with
-- the Vault value master_push_worker_token. The token is generated inside the
-- database and never leaves it; the Edge Function asks this RPC to compare.
create function public.verify_master_push_worker_token(p_token text)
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
   where s.name = 'master_push_worker_token';
  if v_expected is null or length(v_expected) < 32 or p_token is null then
    return false;
  end if;
  -- Compare digests so the comparison time does not depend on a shared prefix.
  return pg_catalog.sha256(convert_to(p_token, 'UTF8'))
       = pg_catalog.sha256(convert_to(v_expected, 'UTF8'));
end;
$$;

revoke all on function public.verify_master_push_worker_token(text) from public, anon, authenticated;
grant execute on function public.verify_master_push_worker_token(text) to service_role;
