-- ============================================================================
-- TechTotsGen — Step 4 (Migration 010): Transactional RPCs & Schema Alignment
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 009 without modifying history.
--   * Reuses private.* security infrastructure from Migration 008
--     (private.is_service_or_admin_context, private.begin_trusted_rpc,
--     private.end_trusted_rpc, private.is_trusted_internal_rpc) and
--     Migration 009 helpers (public.is_platform_moderator,
--     public.is_community_mod_or_owner, public.is_active_community_member,
--     private.are_users_blocked).
--   * All SECURITY DEFINER functions declare explicit safe search_path
--     starting with pg_catalog, public (or pg_catalog, public, auth for
--     delete_own_account) and restrict EXECUTE grants.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- A. EVENT REGISTRATION, ATOMIC CAPACITY ENFORCEMENT & FIFO WAITLIST PROMOTION
-- ----------------------------------------------------------------------------

alter table public.events
  drop constraint if exists chk_events_capacity_positive;
alter table public.events
  add constraint chk_events_capacity_positive
  check (capacity >= 1) not valid;

alter table public.events
  drop constraint if exists chk_events_valid_window;
alter table public.events
  add constraint chk_events_valid_window
  check (ends_at > starts_at) not valid;

-- Lock down direct client INSERT/UPDATE/DELETE on event_registrations so all
-- capacity checks, duplicate prevention, and waitlist promotions go through
-- transactional RPCs.
drop policy if exists "event_reg_insert_own" on public.event_registrations;
drop policy if exists "event_reg_update_own" on public.event_registrations;
drop policy if exists "event_reg_delete_own" on public.event_registrations;

create or replace function public.guard_event_registration_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if private.is_service_or_admin_context() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op in ('INSERT', 'UPDATE')
     and (
       private.is_trusted_internal_rpc('register_for_event')
       or private.is_trusted_internal_rpc('cancel_event_registration')
       or private.is_trusted_internal_rpc('delete_own_account')
     ) then
    return new;
  end if;

  if tg_op = 'DELETE'
     and private.is_trusted_internal_rpc('delete_own_account') then
    return old;
  end if;

  raise exception 'Use the event registration and cancellation workflow to manage registrations.';
end;
$$;

revoke all on function public.guard_event_registration_write() from public, anon, authenticated;

drop trigger if exists trg_guard_event_registration_write on public.event_registrations;
create trigger trg_guard_event_registration_write
  before insert or update or delete on public.event_registrations
  for each row execute function public.guard_event_registration_write();

create or replace function public.register_for_event(
  p_event_id uuid,
  p_attendee_name text default null,
  p_track_interest text default 'General Audience'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_account_status text;
  v_fallback_name text;
  v_event record;
  v_existing record;
  v_confirmed_before integer := 0;
  v_status text;
  v_ticket_code text;
  v_clean_name text;
  v_clean_track text;
  v_row public.event_registrations%rowtype;
  v_confirmed_count integer := 0;
  v_waitlist_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Please sign in to register for this event.';
  end if;

  select
    p.status,
    coalesce(nullif(pg_catalog.btrim(p.display_name), ''), nullif(pg_catalog.btrim(p.username), ''), 'Registered Builder')
  into v_account_status, v_fallback_name
  from public.profiles p
  where p.id = v_uid;

  if v_account_status is distinct from 'active' then
    raise exception 'An active account is required to register for events.';
  end if;

  -- Lock the event row to serialize concurrent registrations against capacity
  select e.id, e.capacity
  into v_event
  from public.events e
  where e.id = p_event_id
  for update;

  if v_event.id is null then
    raise exception 'Event not found.';
  end if;

  select *
  into v_existing
  from public.event_registrations er
  where er.event_id = p_event_id
    and er.user_id = v_uid
  for update;

  if v_existing.event_id is not null and v_existing.status in ('confirmed', 'waitlist') then
    raise exception 'You are already registered for this event.';
  end if;

  select count(*)::integer
  into v_confirmed_before
  from public.event_registrations er
  where er.event_id = p_event_id
    and er.status = 'confirmed';

  v_status := case
    when v_confirmed_before < greatest(1, v_event.capacity) then 'confirmed'
    else 'waitlist'
  end;

  v_clean_name := coalesce(nullif(pg_catalog.btrim(coalesce(p_attendee_name, '')), ''), v_fallback_name);
  v_clean_track := coalesce(nullif(pg_catalog.btrim(coalesce(p_track_interest, '')), ''), 'General Audience');
  v_ticket_code := '#TTG-' || pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(gen_random_uuid()::text, '-', ''), 1, 6));

  perform private.begin_trusted_rpc('register_for_event');
  begin
    insert into public.event_registrations (
      event_id,
      user_id,
      track_interest,
      status,
      ticket_code,
      attendee_name,
      registered_at
    )
    values (
      p_event_id,
      v_uid,
      v_clean_track,
      v_status,
      v_ticket_code,
      v_clean_name,
      now()
    )
    on conflict (event_id, user_id) do update
      set track_interest = excluded.track_interest,
          status = excluded.status,
          ticket_code = excluded.ticket_code,
          attendee_name = excluded.attendee_name,
          registered_at = now()
    returning * into v_row;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  select
    count(*) filter (where er.status = 'confirmed')::integer,
    count(*) filter (where er.status = 'waitlist')::integer
  into v_confirmed_count, v_waitlist_count
  from public.event_registrations er
  where er.event_id = p_event_id;

  return pg_catalog.jsonb_build_object(
    'event_id', v_row.event_id,
    'user_id', v_row.user_id,
    'track_interest', v_row.track_interest,
    'status', v_row.status,
    'ticket_code', v_row.ticket_code,
    'attendee_name', v_row.attendee_name,
    'registered_at', v_row.registered_at,
    'confirmed_count', v_confirmed_count,
    'waitlist_count', v_waitlist_count
  );
end;
$$;

revoke all on function public.register_for_event(uuid, text, text) from public, anon;
grant execute on function public.register_for_event(uuid, text, text) to authenticated;

create or replace function public.cancel_event_registration(
  p_event_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_event record;
  v_existing record;
  v_confirmed_after integer := 0;
  v_promoted_uid uuid := null;
  v_confirmed_count integer := 0;
  v_waitlist_count integer := 0;
begin
  if v_uid is null then
    raise exception 'Please sign in to manage your event registration.';
  end if;

  select e.id, e.capacity
  into v_event
  from public.events e
  where e.id = p_event_id
  for update;

  if v_event.id is null then
    raise exception 'Event not found.';
  end if;

  select *
  into v_existing
  from public.event_registrations er
  where er.event_id = p_event_id
    and er.user_id = v_uid
  for update;

  if v_existing.event_id is null or v_existing.status = 'cancelled' then
    select
      count(*) filter (where er.status = 'confirmed')::integer,
      count(*) filter (where er.status = 'waitlist')::integer
    into v_confirmed_count, v_waitlist_count
    from public.event_registrations er
    where er.event_id = p_event_id;

    return pg_catalog.jsonb_build_object(
      'cancelled', false,
      'promoted_user_id', null,
      'confirmed_count', v_confirmed_count,
      'waitlist_count', v_waitlist_count
    );
  end if;

  perform private.begin_trusted_rpc('cancel_event_registration');
  begin
    update public.event_registrations
    set status = 'cancelled'
    where event_id = p_event_id
      and user_id = v_uid;

    if v_existing.status = 'confirmed' then
      select count(*)::integer
      into v_confirmed_after
      from public.event_registrations er
      where er.event_id = p_event_id
        and er.status = 'confirmed';

      if v_confirmed_after < greatest(1, v_event.capacity) then
        select er.user_id
        into v_promoted_uid
        from public.event_registrations er
        where er.event_id = p_event_id
          and er.status = 'waitlist'
        order by er.registered_at asc, er.user_id asc
        limit 1
        for update;

        if v_promoted_uid is not null then
          update public.event_registrations
          set status = 'confirmed'
          where event_id = p_event_id
            and user_id = v_promoted_uid;
        end if;
      end if;
    end if;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  select
    count(*) filter (where er.status = 'confirmed')::integer,
    count(*) filter (where er.status = 'waitlist')::integer
  into v_confirmed_count, v_waitlist_count
  from public.event_registrations er
  where er.event_id = p_event_id;

  return pg_catalog.jsonb_build_object(
    'cancelled', true,
    'promoted_user_id', v_promoted_uid,
    'confirmed_count', v_confirmed_count,
    'waitlist_count', v_waitlist_count
  );
end;
$$;

revoke all on function public.cancel_event_registration(uuid) from public, anon;
grant execute on function public.cancel_event_registration(uuid) to authenticated;

create or replace function public.get_event_registration_counts()
returns table (
  event_id uuid,
  confirmed_count bigint,
  waitlist_count bigint
)
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select
    er.event_id,
    count(*) filter (where er.status = 'confirmed')::bigint as confirmed_count,
    count(*) filter (where er.status = 'waitlist')::bigint as waitlist_count
  from public.event_registrations er
  where er.status in ('confirmed', 'waitlist')
  group by er.event_id;
$$;

revoke all on function public.get_event_registration_counts() from public;
grant execute on function public.get_event_registration_counts() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- B. ATOMIC SAFETY REPORT MODERATION, AUDIT IMMUTABILITY & COMMUNITY MOD RPC
-- ----------------------------------------------------------------------------

alter table public.reports
  add column if not exists resolved_by uuid references public.profiles(id) on delete set null,
  add column if not exists resolved_at timestamptz;

create or replace function public.guard_report_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if not private.is_trusted_internal_rpc('resolve_safety_report')
     or not public.is_platform_moderator() then
    raise exception 'Safety reports must be resolved through the moderation workflow.';
  end if;

  if new.id is distinct from old.id
     or new.reporter_id is distinct from old.reporter_id
     or new.target_type is distinct from old.target_type
     or new.target_id is distinct from old.target_id
     or new.reason is distinct from old.reason
     or new.details is distinct from old.details
     or new.created_at is distinct from old.created_at then
    raise exception 'Immutable report fields cannot be altered during resolution.';
  end if;

  if old.status is distinct from 'open' then
    raise exception 'This report has already been resolved or dismissed.';
  end if;

  if new.status not in ('resolved', 'dismissed') then
    raise exception 'Invalid report resolution status.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_report_update() from public, anon, authenticated;

drop trigger if exists trg_guard_report_update on public.reports;
create trigger trg_guard_report_update
  before update on public.reports
  for each row execute function public.guard_report_update();

create or replace function public.guard_moderation_action_immutable()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if private.is_service_or_admin_context() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  raise exception 'Moderation action audit logs are immutable.';
end;
$$;

revoke all on function public.guard_moderation_action_immutable() from public, anon, authenticated;

drop trigger if exists trg_guard_moderation_action_immutable on public.moderation_actions;
create trigger trg_guard_moderation_action_immutable
  before update or delete on public.moderation_actions
  for each row execute function public.guard_moderation_action_immutable();

-- Update Migration 009 insert guard so report-linked moderation actions must go
-- through resolve_safety_report() and community post actions support moderate_community_post().
create or replace function public.guard_moderation_action_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null or new.moderator_id is distinct from v_uid then
    raise exception 'Moderation actions must record the authenticated moderator.';
  end if;

  if private.is_trusted_internal_rpc('resolve_safety_report') then
    if not public.is_platform_moderator() then
      raise exception 'Platform moderator permissions required to resolve reports.';
    end if;
    if new.report_id is null or not exists (
      select 1 from public.reports r where r.id = new.report_id
    ) then
      raise exception 'Referenced report does not exist.';
    end if;
    new.created_at := now();
    return new;
  end if;

  if new.report_id is not null then
    raise exception 'Report-linked moderation actions must be recorded through resolve_safety_report.';
  end if;

  if public.is_platform_moderator() then
    new.created_at := now();
    return new;
  end if;

  if new.target_type = 'post'
     and new.action in ('approve', 'remove')
     and exists (
       select 1 from public.posts p
       where p.id = new.target_id
         and p.community_id is not null
         and public.is_community_mod_or_owner(p.community_id)
     ) then
    new.created_at := now();
    return new;
  end if;

  raise exception 'Only authorized platform or community moderators can record moderation actions.';
end;
$$;

revoke all on function public.guard_moderation_action_insert() from public, anon, authenticated;

-- Extend community update guard & profile guard to allow trusted resolve_safety_report
-- target enforcement while preserving every Migration 008 / 009 client restriction.
create or replace function public.guard_community_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if private.is_trusted_internal_rpc('resolve_safety_report')
     and public.is_platform_moderator() then
    if new.id is distinct from old.id
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Community ownership and identity cannot be reassigned.';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Community ownership and identity cannot be reassigned.';
  end if;

  if auth.uid() is null or not public.is_community_mod_or_owner(old.id) then
    raise exception 'Only community owners or active moderators can update community settings.';
  end if;

  if not public.is_community_owner(old.id) then
    if new.slug is distinct from old.slug
       or new.is_private is distinct from old.is_private
       or new.name is distinct from old.name
       or new.description is distinct from old.description
       or new.category is distinct from old.category
       or new.cover_url is distinct from old.cover_url
       or (pg_catalog.to_jsonb(new) - array['youth_safe_only', 'require_post_approval'])
          is distinct from
          (pg_catalog.to_jsonb(old) - array['youth_safe_only', 'require_post_approval']) then
      raise exception 'Only the community owner can change privacy, slug, or community identity settings.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_community_update() from public, anon, authenticated;

create or replace function public.enforce_profile_guards()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_is_privileged boolean := (
    private.is_service_or_admin_context()
    or private.is_trusted_internal_rpc('delete_own_account')
  );
  v_is_report_mod boolean := (
    tg_op = 'UPDATE'
    and private.is_trusted_internal_rpc('resolve_safety_report')
    and public.is_platform_moderator()
  );
begin
  if new.date_of_birth is not null then
    if not v_is_privileged and (
      new.date_of_birth > current_date
      or new.date_of_birth < date '1900-01-01'
    ) then
      raise exception 'Please provide a valid date of birth.';
    end if;
    new.is_minor := (pg_catalog.date_part('year', pg_catalog.age(current_date, new.date_of_birth)) < 18);
  else
    new.is_minor := true;
  end if;

  if v_is_report_mod then
    if (pg_catalog.to_jsonb(new) - array['status', 'updated_at'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['status', 'updated_at']) then
      raise exception 'Safety report moderation can only update account status.';
    end if;
    new.updated_at := now();
    return new;
  end if;

  if not v_is_privileged then
    if tg_op = 'INSERT' then
      new.platform_role := 'user';
      new.status := 'active';
    elsif tg_op = 'UPDATE' then
      if new.id is distinct from old.id
         or new.created_at is distinct from old.created_at then
        raise exception 'Profile identity and creation timestamp cannot be changed.';
      end if;

      if new.platform_role is distinct from old.platform_role
         or new.status is distinct from old.status then
        raise exception 'Platform role and account status cannot be modified directly.';
      end if;

      if old.date_of_birth is not null and new.date_of_birth is distinct from old.date_of_birth then
        raise exception 'Date of birth cannot be modified once recorded.';
      end if;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.enforce_profile_guards() from public, anon, authenticated;

-- Protect video views_count & creator immutability while supporting record_video_view & resolve_safety_report
create or replace function public.guard_video_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_account_status text;
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if v_uid is null or new.creator_id is distinct from v_uid then
      raise exception 'Videos must be published by the authenticated creator.';
    end if;

    select p.status into v_account_status
    from public.profiles p
    where p.id = v_uid;

    if v_account_status is distinct from 'active' then
      raise exception 'Active account required to publish videos.';
    end if;

    new.views_count := 0;
    new.duration_seconds := greatest(0, coalesce(new.duration_seconds, 0));
    new.created_at := now();
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if private.is_trusted_internal_rpc('record_video_view') then
    if (pg_catalog.to_jsonb(new) - array['views_count'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['views_count'])
       or new.views_count is distinct from old.views_count + 1 then
      raise exception 'Invalid video view increment.';
    end if;
    return new;
  end if;

  if private.is_trusted_internal_rpc('resolve_safety_report')
     and public.is_platform_moderator() then
    if (pg_catalog.to_jsonb(new) - array['is_published'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['is_published']) then
      raise exception 'Safety report moderation can only update video publication status.';
    end if;
    return new;
  end if;

  if v_uid is null or old.creator_id is distinct from v_uid then
    raise exception 'Only the video creator can update this video.';
  end if;

  if new.id is distinct from old.id
     or new.creator_id is distinct from old.creator_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Video identity, creator, and creation timestamp cannot be changed.';
  end if;

  if new.views_count is distinct from old.views_count then
    raise exception 'Video view counts cannot be modified directly.';
  end if;

  new.duration_seconds := greatest(0, coalesce(new.duration_seconds, 0));
  return new;
end;
$$;

revoke all on function public.guard_video_write() from public, anon, authenticated;

drop trigger if exists trg_guard_video_write on public.videos;
create trigger trg_guard_video_write
  before insert or update on public.videos
  for each row execute function public.guard_video_write();

create or replace function public.resolve_safety_report(
  p_report_id uuid,
  p_action text,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_report public.reports%rowtype;
  v_new_report_status text;
  v_action_id uuid;
  v_clean_notes text := pg_catalog.btrim(coalesce(p_notes, ''));
begin
  if v_uid is null or not public.is_platform_moderator() then
    raise exception 'Platform moderator permissions are required to resolve safety reports.';
  end if;

  if p_action not in ('approve', 'remove', 'warn', 'ban') then
    raise exception 'Invalid moderation action.';
  end if;

  select *
  into v_report
  from public.reports r
  where r.id = p_report_id
  for update;

  if v_report.id is null then
    raise exception 'Safety report not found.';
  end if;

  if v_report.status <> 'open' then
    raise exception 'This report has already been resolved or dismissed.';
  end if;

  v_new_report_status := case
    when p_action = 'approve' then 'dismissed'
    else 'resolved'
  end;

  perform private.begin_trusted_rpc('resolve_safety_report');
  begin
    if v_report.target_type = 'post' then
      if p_action in ('remove', 'ban') then
        update public.posts
        set moderation_status = 'removed'
        where id = v_report.target_id;
      elsif p_action = 'approve' then
        update public.posts
        set moderation_status = 'approved'
        where id = v_report.target_id;
      end if;
    elsif v_report.target_type = 'comment' then
      if p_action in ('remove', 'ban') then
        update public.comments
        set moderation_status = 'removed'
        where id = v_report.target_id;
      elsif p_action = 'approve' then
        update public.comments
        set moderation_status = 'approved'
        where id = v_report.target_id;
      end if;
    elsif v_report.target_type = 'video' then
      if p_action in ('remove', 'ban') then
        update public.videos
        set is_published = false
        where id = v_report.target_id;
      elsif p_action = 'approve' then
        update public.videos
        set is_published = true
        where id = v_report.target_id;
      end if;
    elsif v_report.target_type = 'user' then
      if p_action in ('remove', 'ban') then
        update public.profiles
        set status = 'suspended'
        where id = v_report.target_id
          and status <> 'deleted';
      elsif p_action = 'approve' then
        update public.profiles
        set status = 'active'
        where id = v_report.target_id
          and status = 'suspended';
      end if;
    elsif v_report.target_type = 'community' then
      if p_action in ('remove', 'ban') then
        update public.communities
        set is_private = true
        where id = v_report.target_id;
      end if;
    elsif v_report.target_type = 'message' then
      if p_action in ('remove', 'ban') then
        delete from public.messages
        where id = v_report.target_id;
      end if;
    end if;

    update public.reports
    set
      status = v_new_report_status,
      resolved_by = v_uid,
      resolved_at = now()
    where id = p_report_id;

    insert into public.moderation_actions (
      moderator_id,
      report_id,
      target_type,
      target_id,
      action,
      notes
    )
    values (
      v_uid,
      p_report_id,
      v_report.target_type,
      v_report.target_id,
      p_action,
      v_clean_notes
    )
    returning id into v_action_id;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  return pg_catalog.jsonb_build_object(
    'report_id', p_report_id,
    'report_status', v_new_report_status,
    'action', p_action,
    'moderation_action_id', v_action_id,
    'target_type', v_report.target_type,
    'target_id', v_report.target_id
  );
end;
$$;

revoke all on function public.resolve_safety_report(uuid, text, text) from public, anon;
grant execute on function public.resolve_safety_report(uuid, text, text) to authenticated;

create or replace function public.moderate_community_post(
  p_post_id uuid,
  p_action text,
  p_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_post record;
  v_new_status text;
  v_action_id uuid;
  v_clean_notes text;
begin
  if v_uid is null then
    raise exception 'Authentication required to moderate community posts.';
  end if;

  if p_action not in ('approve', 'remove') then
    raise exception 'Invalid community moderation action.';
  end if;

  select p.id, p.community_id, p.moderation_status
  into v_post
  from public.posts p
  where p.id = p_post_id
  for update;

  if v_post.id is null then
    raise exception 'Post not found.';
  end if;

  if not public.is_platform_moderator()
     and not (v_post.community_id is not null and public.is_community_mod_or_owner(v_post.community_id)) then
    raise exception 'Community or platform moderator permissions are required.';
  end if;

  v_new_status := case
    when p_action = 'approve' then 'approved'
    else 'removed'
  end;
  v_clean_notes := coalesce(
    nullif(pg_catalog.btrim(coalesce(p_notes, '')), ''),
    'Community moderation queue action: ' || p_action
  );

  perform private.begin_trusted_rpc('moderate_community_post');
  begin
    update public.posts
    set moderation_status = v_new_status
    where id = p_post_id;

    insert into public.moderation_actions (
      moderator_id,
      report_id,
      target_type,
      target_id,
      action,
      notes
    )
    values (
      v_uid,
      null,
      'post',
      p_post_id,
      p_action,
      v_clean_notes
    )
    returning id into v_action_id;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  return pg_catalog.jsonb_build_object(
    'post_id', p_post_id,
    'moderation_status', v_new_status,
    'moderation_action_id', v_action_id
  );
end;
$$;

revoke all on function public.moderate_community_post(uuid, text, text) from public, anon;
grant execute on function public.moderate_community_post(uuid, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- C. HARDENED ACCOUNT DELETION & STRUCTURED STATUS REPORTING
-- ----------------------------------------------------------------------------
-- Edge Function Architecture Note (Production Supabase):
--   Deleting from auth.users directly inside a SECURITY DEFINER Postgres RPC
--   can fail with insufficient_privilege or foreign_key_violation (when
--   ON DELETE RESTRICT references such as communities.created_by,
--   events.organizer_id, conversations.created_by, or
--   moderation_actions.moderator_id exist). For guaranteed auth.users
--   removal/revocation in production, deploy a server-side Supabase Edge
--   Function that verifies the caller JWT, invokes delete_own_account() or
--   handles RESTRICT transfers, and calls supabaseAdmin.auth.admin.deleteUser(uid)
--   with the server-only service key (never placed in client src/).

drop function if exists public.delete_own_account();

create or replace function public.delete_own_account()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_reg record;
  v_event_cap integer;
  v_confirmed_after integer;
  v_promoted_uid uuid;
  v_reason text := null;
  v_anon_username text;
begin
  if v_uid is null then
    raise exception 'Authentication required to delete your account.';
  end if;

  v_anon_username := 'del_' || pg_catalog.substr(pg_catalog.replace(v_uid::text, '-', ''), 1, 16);

  perform private.begin_trusted_rpc('delete_own_account');
  begin
    -- Release any confirmed event seats cleanly and promote FIFO waitlisted users
    for v_reg in
      select er.event_id, er.status
      from public.event_registrations er
      where er.user_id = v_uid
      for update
    loop
      if v_reg.status = 'confirmed' then
        select e.capacity
        into v_event_cap
        from public.events e
        where e.id = v_reg.event_id
        for update;

        delete from public.event_registrations
        where event_id = v_reg.event_id
          and user_id = v_uid;

        if v_event_cap is not null then
          select count(*)::integer
          into v_confirmed_after
          from public.event_registrations er2
          where er2.event_id = v_reg.event_id
            and er2.status = 'confirmed';

          if v_confirmed_after < greatest(1, v_event_cap) then
            select er3.user_id
            into v_promoted_uid
            from public.event_registrations er3
            where er3.event_id = v_reg.event_id
              and er3.status = 'waitlist'
            order by er3.registered_at asc, er3.user_id asc
            limit 1
            for update;

            if v_promoted_uid is not null then
              update public.event_registrations
              set status = 'confirmed'
              where event_id = v_reg.event_id
                and user_id = v_promoted_uid;
            end if;
          end if;
        end if;
      else
        delete from public.event_registrations
        where event_id = v_reg.event_id
          and user_id = v_uid;
      end if;
    end loop;

    -- Remove personal dependent records before auth/profile deletion or anonymization
    delete from public.user_interests where user_id = v_uid;
    delete from public.follows where follower_id = v_uid or following_id = v_uid;
    delete from public.saved_items where user_id = v_uid;
    delete from public.notifications where user_id = v_uid;
    delete from public.user_reading_progress where user_id = v_uid;
    delete from public.bible_bookmarks where user_id = v_uid;
    delete from public.bible_notes where user_id = v_uid;
    delete from public.bible_history where user_id = v_uid;
    delete from public.user_preferences where user_id = v_uid;

    begin
      delete from auth.users where id = v_uid;

      perform private.end_trusted_rpc();
      return pg_catalog.jsonb_build_object(
        'auth_deleted', true,
        'mode', 'hard_deleted',
        'requires_admin_auth_cleanup', false,
        'reason', null
      );
    exception
      when foreign_key_violation then
        v_reason := 'foreign_key_violation';
      when insufficient_privilege then
        v_reason := 'insufficient_privilege';
    end;

    update public.profiles
    set
      status = 'deleted',
      username = v_anon_username,
      display_name = 'Deleted Builder',
      first_name = '',
      last_name = '',
      bio = '',
      avatar_url = null,
      date_of_birth = null,
      is_minor = true,
      onboarding_completed = false
    where id = v_uid;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  return pg_catalog.jsonb_build_object(
    'auth_deleted', false,
    'mode', 'anonymized',
    'requires_admin_auth_cleanup', true,
    'reason', v_reason
  );
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- ----------------------------------------------------------------------------
-- D. SCHEMA & SERVICE ALIGNMENT
-- ----------------------------------------------------------------------------

-- 1. bible_history.translation
alter table public.bible_history
  add column if not exists translation text not null default 'WEB';

alter table public.bible_history
  drop constraint if exists chk_bible_history_translation;
alter table public.bible_history
  add constraint chk_bible_history_translation
  check (translation in ('BSB', 'WEB', 'KJV', 'ASV')) not valid;

-- 2. bible_bookmarks.excerpt
alter table public.bible_bookmarks
  add column if not exists excerpt text not null default '';

-- 3. bible_reading_plans.participants_count synchronization trigger
alter table public.bible_reading_plans
  drop constraint if exists chk_bible_plans_participants_non_negative;
alter table public.bible_reading_plans
  add constraint chk_bible_plans_participants_non_negative
  check (participants_count >= 0) not valid;

create or replace function public.sync_reading_plan_participants_count()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    update public.bible_reading_plans
    set participants_count = participants_count + 1
    where id = new.plan_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.bible_reading_plans
    set participants_count = greatest(0, participants_count - 1)
    where id = old.plan_id;
    return old;
  end if;
  return null;
end;
$$;

revoke all on function public.sync_reading_plan_participants_count() from public, anon, authenticated;

drop trigger if exists trg_sync_reading_plan_participants_count on public.user_reading_progress;
create trigger trg_sync_reading_plan_participants_count
  after insert or delete on public.user_reading_progress
  for each row execute function public.sync_reading_plan_participants_count();

create or replace function public.guard_user_reading_progress()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if new.user_id is distinct from old.user_id
     or new.plan_id is distinct from old.plan_id then
    raise exception 'Reading progress user and plan cannot be reassigned.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_user_reading_progress() from public, anon, authenticated;

drop trigger if exists trg_guard_user_reading_progress on public.user_reading_progress;
create trigger trg_guard_user_reading_progress
  before update on public.user_reading_progress
  for each row execute function public.guard_user_reading_progress();

-- 4. videos constraints & atomic view counter RPC
alter table public.videos
  drop constraint if exists chk_videos_duration_non_negative;
alter table public.videos
  add constraint chk_videos_duration_non_negative
  check (duration_seconds >= 0) not valid;

alter table public.videos
  drop constraint if exists chk_videos_views_non_negative;
alter table public.videos
  add constraint chk_videos_views_non_negative
  check (views_count >= 0) not valid;

create or replace function public.record_video_view(
  p_video_id uuid
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_video record;
  v_new_count integer;
begin
  if p_video_id is null then
    raise exception 'Video identifier is required.';
  end if;

  select v.id, v.is_published, v.creator_id, v.views_count
  into v_video
  from public.videos v
  where v.id = p_video_id
  for update;

  if v_video.id is null then
    raise exception 'Video not found.';
  end if;

  if not v_video.is_published and v_video.creator_id is distinct from v_uid then
    raise exception 'Video is unavailable.';
  end if;

  if v_uid is not null and private.are_users_blocked(v_uid, v_video.creator_id) then
    raise exception 'Video is unavailable.';
  end if;

  perform private.begin_trusted_rpc('record_video_view');
  begin
    update public.videos
    set views_count = views_count + 1
    where id = p_video_id
    returning views_count into v_new_count;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  return v_new_count;
end;
$$;

revoke all on function public.record_video_view(uuid) from public;
grant execute on function public.record_video_view(uuid) to anon, authenticated;

-- 5. Safe discussion reply counts RPC
create or replace function public.get_discussion_reply_counts(
  p_discussion_ids uuid[]
)
returns table (
  discussion_id uuid,
  reply_count bigint
)
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select
    cd.id as discussion_id,
    count(cm.id)::bigint as reply_count
  from public.community_discussions cd
  join public.communities c
    on c.id = cd.community_id
  left join public.comments cm
    on cm.target_type = 'discussion'
   and cm.target_id = cd.id
   and cm.moderation_status = 'approved'
   and (auth.uid() is null or not private.are_users_blocked(auth.uid(), cm.author_id))
  where cd.id = any(coalesce(p_discussion_ids, '{}'::uuid[]))
    and (
      c.is_private = false
      or c.created_by = auth.uid()
      or public.is_active_community_member(c.id)
    )
    and (auth.uid() is null or not private.are_users_blocked(auth.uid(), cd.author_id))
  group by cd.id;
$$;

revoke all on function public.get_discussion_reply_counts(uuid[]) from public;
grant execute on function public.get_discussion_reply_counts(uuid[]) to anon, authenticated;

-- 6. support_tickets moderator triage columns, RLS & update guard
alter table public.support_tickets
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists resolved_by uuid references public.profiles(id) on delete set null,
  add column if not exists moderator_notes text not null default '';

drop policy if exists "support_tickets_update_mod" on public.support_tickets;
create policy "support_tickets_update_mod" on public.support_tickets
  for update
  using (public.is_platform_moderator())
  with check (public.is_platform_moderator());

create or replace function public.guard_support_ticket_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Authentication required to submit or update support tickets.';
  end if;

  if tg_op = 'INSERT' then
    if new.user_id is distinct from v_uid then
      raise exception 'Support tickets must belong to the authenticated user.';
    end if;

    new.status := 'open';
    new.resolved_by := null;
    new.moderator_notes := '';
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if not public.is_platform_moderator() then
    raise exception 'Only platform moderators can update support ticket status.';
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.topic is distinct from old.topic
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'Support ticket content, author, and timestamps cannot be changed.';
  end if;

  if new.status not in ('open', 'in_progress', 'resolved') then
    raise exception 'Invalid support ticket status.';
  end if;

  new.moderator_notes := pg_catalog.btrim(coalesce(new.moderator_notes, ''));
  new.resolved_by := case
    when new.status = 'resolved' then v_uid
    else null
  end;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_support_ticket_write() from public, anon, authenticated;

drop trigger if exists trg_guard_support_ticket_write on public.support_tickets;
create trigger trg_guard_support_ticket_write
  before insert or update on public.support_tickets
  for each row execute function public.guard_support_ticket_write();
