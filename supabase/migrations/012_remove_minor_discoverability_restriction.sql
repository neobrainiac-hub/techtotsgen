-- ============================================================================
-- TechTotsGen — Migration 012: Remove Minor Discoverability Restriction
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 011 without modifying history.
--   * Minor (<18) accounts may now opt into profile discoverability exactly
--     like any other member. The Youth Safeguard DM restriction
--     (dm_permission = 'everyone' stays blocked for minors) is preserved.
--   * get_discoverable_profiles no longer excludes minors whose
--     discoverable_profile preference is true.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Allow discoverable_profile = true for minors in the preferences guard
-- ----------------------------------------------------------------------------
create or replace function public.guard_user_preferences()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if private.is_service_or_admin_context()
     or private.is_trusted_internal_rpc('sync_minor_user_preferences') then
    return new;
  end if;

  if v_uid is null or new.user_id is distinct from v_uid then
    raise exception 'Users can only manage their own preferences.';
  end if;

  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'Preference ownership cannot be reassigned.';
  end if;

  if private.is_minor_user(new.user_id) then
    if new.dm_permission = 'everyone' then
      raise exception 'Youth Safeguard Mode does not permit direct messages from everyone.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_user_preferences() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Minor profile sync keeps the DM safeguard but no longer forces
--    discoverability off
-- ----------------------------------------------------------------------------
create or replace function public.sync_minor_user_preferences()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.is_minor = true then
    perform private.begin_trusted_rpc('sync_minor_user_preferences');
    begin
      update public.user_preferences
      set
        dm_permission = 'followers',
        updated_at = now()
      where user_id = new.id
        and dm_permission = 'everyone';

      perform private.end_trusted_rpc();
    exception
      when others then
        perform private.end_trusted_rpc();
        raise;
    end;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_minor_user_preferences() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Discoverable profiles include minors who opted in
-- ----------------------------------------------------------------------------
create or replace function public.get_discoverable_profiles(
  p_query text default '',
  p_roles text[] default null,
  p_limit integer default 12
)
returns table (
  id uuid,
  username text,
  display_name text,
  bio text,
  avatar_url text,
  primary_role text
)
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select
    p.id,
    p.username,
    p.display_name,
    p.bio,
    p.avatar_url,
    p.primary_role
  from public.profiles p
  join public.user_preferences up
    on up.user_id = p.id
  where p.status = 'active'
    and p.onboarding_completed = true
    and up.discoverable_profile = true
    and p.username is not null
    and (auth.uid() is null or p.id <> auth.uid())
    and (auth.uid() is null or not private.are_users_blocked(auth.uid(), p.id))
    and (p_roles is null or p.primary_role = any(p_roles))
    and (
      pg_catalog.btrim(coalesce(p_query, '')) = ''
      or p.username ilike '%' || pg_catalog.btrim(p_query) || '%'
      or p.display_name ilike '%' || pg_catalog.btrim(p_query) || '%'
    )
  order by p.created_at desc
  limit greatest(1, least(coalesce(p_limit, 12), 50));
$$;

revoke all on function public.get_discoverable_profiles(text, text[], integer) from public;
grant execute on function public.get_discoverable_profiles(text, text[], integer) to anon, authenticated;
