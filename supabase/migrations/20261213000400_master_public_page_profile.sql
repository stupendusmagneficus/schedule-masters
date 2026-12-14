-- Optional public page details shown on the booking page: one-line address,
-- short "about" text, Instagram handle (stored without @) and cancellation
-- policy. All plain text, nullable and length-limited.
alter table public.workspaces
  add column public_address text
    check (public_address is null or (
      length(public_address) between 1 and 200
      and public_address !~ '[[:cntrl:]]'
    )),
  add column public_about text
    check (public_about is null or (
      length(public_about) between 1 and 300
      and regexp_replace(public_about, E'[\\n]', '', 'g') !~ '[[:cntrl:]]'
    )),
  add column public_instagram_handle text
    check (public_instagram_handle is null
      or public_instagram_handle ~ '^[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?$'),
  add column public_cancellation_policy text
    check (public_cancellation_policy is null or (
      length(public_cancellation_policy) between 1 and 300
      and regexp_replace(public_cancellation_policy, E'[\\n]', '', 'g') !~ '[[:cntrl:]]'
    ));

create function public.update_master_public_profile(
  p_workspace_id uuid,
  p_address text default null,
  p_about text default null,
  p_instagram_handle text default null,
  p_cancellation_policy text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_address text := nullif(btrim(coalesce(p_address, '')), '');
  v_about text := nullif(btrim(replace(coalesce(p_about, ''), E'\r\n', E'\n')), '');
  v_policy text := nullif(btrim(replace(coalesce(p_cancellation_policy, ''), E'\r\n', E'\n')), '');
  -- Accepts "@anna.nails", "anna.nails" or a pasted profile URL
  -- ("https://www.instagram.com/anna.nails/?hl=en"); stores the bare handle.
  v_instagram text := nullif(lower(regexp_replace(
    regexp_replace(
      regexp_replace(btrim(coalesce(p_instagram_handle, '')), '^(https?://)?(www\.)?instagram\.com/', '', 'i'),
      '[/?#].*$', ''),
    '^@', '')), '');
begin
  if auth.uid() is null then
    raise exception using message = 'Authentication is required';
  end if;
  if v_address is not null
     and (length(v_address) > 200 or v_address ~ '[[:cntrl:]]') then
    raise exception using message = 'Address must be one line of at most 200 characters';
  end if;
  if v_about is not null
     and (length(v_about) > 300 or regexp_replace(v_about, E'[\\n]', '', 'g') ~ '[[:cntrl:]]') then
    raise exception using message = 'About text must be at most 300 characters';
  end if;
  if v_policy is not null
     and (length(v_policy) > 300 or regexp_replace(v_policy, E'[\\n]', '', 'g') ~ '[[:cntrl:]]') then
    raise exception using message = 'Cancellation policy must be at most 300 characters';
  end if;
  if v_instagram is not null
     and v_instagram !~ '^[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?$' then
    raise exception using message = 'Instagram handle is invalid';
  end if;

  update public.workspaces w
     set public_address = v_address,
         public_about = v_about,
         public_instagram_handle = v_instagram,
         public_cancellation_policy = v_policy
   where w.id = p_workspace_id
     and exists (
       select 1 from public.workspace_members wm
        where wm.workspace_id = w.id
          and wm.user_id = auth.uid()
          and wm.role = 'owner'
     );
  if not found then
    raise exception using message = 'Workspace access denied';
  end if;

  return jsonb_build_object(
    'address', v_address,
    'about', v_about,
    'instagram', v_instagram,
    'cancellationPolicy', v_policy
  );
end;
$$;

revoke all on function public.update_master_public_profile(uuid, text, text, text, text)
  from public, anon;
grant execute on function public.update_master_public_profile(uuid, text, text, text, text)
  to authenticated;

create or replace function public.get_public_booking_context(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_workspace public.workspaces%rowtype;
  v_slug text;
begin
  select w.* into v_workspace
    from public.booking_links bl
    join public.workspaces w on w.id = bl.workspace_id
   where bl.slug = lower(trim(p_slug))
     and bl.is_active = true
     and w.status = 'active';
  v_slug := lower(trim(p_slug));

  if v_workspace.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'workspace', jsonb_build_object(
      'id', v_workspace.id,
      'name', v_workspace.name,
      'timezone', v_workspace.timezone,
      'slug', v_slug,
      'address', v_workspace.public_address,
      'about', v_workspace.public_about,
      'instagram', v_workspace.public_instagram_handle,
      'cancellationPolicy', v_workspace.public_cancellation_policy
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'description', s.description,
        'category', s.category,
        'translations', s.translations,
        'durationMinutes', s.duration_minutes,
        'priceAmount', s.price_amount,
        'currency', s.currency
      ) order by s.sort_order, s.name)
        from public.services s
       where s.workspace_id = v_workspace.id
         and s.is_active = true
         and s.archived_at is null
    ), '[]'::jsonb)
  );
end;
$$;
