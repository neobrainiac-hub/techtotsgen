-- ============================================================================
-- TechTotsGen — Migration 019: Profiles are discoverable by default
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 018 without modifying history.
--   * Migration 009 made the signup trigger insert
--     user_preferences.discoverable_profile = false, and nothing ever turned
--     it back on: only the Settings toggle writes that column. Because
--     get_discoverable_profiles() requires discoverable_profile = true, every
--     account was invisible to people search, so looking someone up by display
--     name or @username always returned nothing.
--   * New accounts now start discoverable, matching the app's Settings default.
--     Members can still switch it off in Settings -> Discoverable profile.
--   * Existing rows are backfilled so profiles created under the old default
--     become searchable again.
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_full_name text;
  v_first text;
  v_last text;
begin
  v_full_name := coalesce(pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name'), '');
  v_first := pg_catalog.split_part(v_full_name, ' ', 1);
  if pg_catalog.strpos(v_full_name, ' ') > 0 then
    v_last := pg_catalog.btrim(pg_catalog.substr(v_full_name, pg_catalog.strpos(v_full_name, ' ') + 1));
  else
    v_last := '';
  end if;

  insert into public.profiles (
    id,
    first_name,
    last_name,
    display_name,
    is_minor,
    onboarding_completed
  )
  values (
    new.id,
    v_first,
    v_last,
    v_full_name,
    true,
    false
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (
    user_id,
    dm_permission,
    discoverable_profile
  )
  values (
    new.id,
    'followers',
    true
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Backfill: profiles created while the trigger defaulted discoverability off.
-- Runs as the migration owner, which private.is_service_or_admin_context()
-- recognises, so the user_preferences guard allows it.
-- ----------------------------------------------------------------------------
update public.user_preferences up
set discoverable_profile = true,
    updated_at = now()
where up.discoverable_profile = false;
