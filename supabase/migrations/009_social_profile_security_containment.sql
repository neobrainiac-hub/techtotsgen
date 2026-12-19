-- ============================================================================
-- TechTotsGen — Phase 2 (Migration 009): Social, Messaging, Profile & Moderation
-- Security Containment (V-12 through V-16, V-21, V-22)
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 008 without modifying history.
--   * Reuses private.* security infrastructure from Migration 008
--     (private.is_service_or_admin_context, private.begin_trusted_rpc,
--     private.end_trusted_rpc, private.is_trusted_internal_rpc).
--   * All SECURITY DEFINER functions set search_path = pg_catalog, public
--     (or pg_catalog, public, auth for delete_own_account) and restrict grants.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. SHARED AUTH, ROLE & RELATIONSHIP HELPERS
-- ----------------------------------------------------------------------------

create or replace function public.is_platform_moderator()
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
      and p.platform_role in ('moderator', 'admin')
  );
$$;

revoke all on function public.is_platform_moderator() from public;
grant execute on function public.is_platform_moderator() to anon, authenticated;

create or replace function public.is_active_community_member(comm_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and comm_id is not null
  and exists (
    select 1
    from public.community_memberships cm
    where cm.community_id = comm_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
  );
$$;

revoke all on function public.is_active_community_member(uuid) from public;
grant execute on function public.is_active_community_member(uuid) to anon, authenticated;

create or replace function private.is_minor_user(target_uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select target_uid is not null
  and exists (
    select 1
    from public.profiles p
    where p.id = target_uid
      and p.is_minor = true
  );
$$;

revoke all on function private.is_minor_user(uuid) from public, anon, authenticated;

create or replace function private.are_users_blocked(user_a uuid, user_b uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select user_a is not null
  and user_b is not null
  and exists (
    select 1
    from public.user_blocks b
    where (b.blocker_id = user_a and b.blocked_id = user_b)
       or (b.blocker_id = user_b and b.blocked_id = user_a)
  );
$$;

revoke all on function private.are_users_blocked(uuid, uuid) from public, anon, authenticated;

create or replace function public.can_invite_to_group(conv_id uuid, target_uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and conv_id is not null
  and target_uid is not null
  and target_uid <> auth.uid()
  and public.is_conversation_admin(conv_id)
  and exists (
    select 1
    from public.conversations c
    where c.id = conv_id
      and c.type = 'group'
  )
  and exists (
    select 1
    from public.profiles p
    where p.id = target_uid
      and p.status = 'active'
  )
  and not private.are_users_blocked(auth.uid(), target_uid)
  and (
    not private.is_minor_user(target_uid)
    or exists (
      select 1
      from public.follows f1
      join public.follows f2
        on f1.follower_id = f2.following_id
       and f1.following_id = f2.follower_id
      where f1.follower_id = auth.uid()
        and f1.following_id = target_uid
    )
  );
$$;

revoke all on function public.can_invite_to_group(uuid, uuid) from public;
grant execute on function public.can_invite_to_group(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 1. V-12: POSTS AUTHORIZATION, APPROVAL WORKFLOW & FIELD PROTECTION
-- ----------------------------------------------------------------------------

drop policy if exists "posts_select_visible" on public.posts;
create policy "posts_select_visible" on public.posts
  for select using (
    (
      (
        moderation_status = 'approved'
        and (
          author_id = auth.uid()
          or (
            (
              community_id is null
              or not exists (
                select 1 from public.communities c
                where c.id = posts.community_id and c.is_private = true
              )
              or public.is_active_community_member(community_id)
            )
            and (
              visibility = 'public'
              or (
                visibility = 'followers'
                and exists (
                  select 1 from public.follows f
                  where f.follower_id = auth.uid()
                    and f.following_id = posts.author_id
                )
              )
              or (
                visibility = 'community'
                and community_id is not null
                and public.is_active_community_member(community_id)
              )
            )
          )
        )
      )
      or (
        community_id is not null
        and public.is_community_mod_or_owner(community_id)
      )
      or public.is_platform_moderator()
    )
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = posts.author_id)
         or (b.blocker_id = posts.author_id and b.blocked_id = auth.uid())
    )
  );

drop policy if exists "posts_insert_own" on public.posts;
create policy "posts_insert_own" on public.posts
  for insert with check (
    auth.uid() = author_id
    and (
      (community_id is null and visibility in ('public', 'followers'))
      or (community_id is not null and public.is_active_community_member(community_id))
    )
  );

drop policy if exists "posts_update_own" on public.posts;
create policy "posts_update_own" on public.posts
  for update
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

drop policy if exists "posts_mod_update" on public.posts;
create policy "posts_mod_update" on public.posts
  for update
  using (
    (community_id is not null and public.is_community_mod_or_owner(community_id))
    or public.is_platform_moderator()
  )
  with check (
    (community_id is not null and public.is_community_mod_or_owner(community_id))
    or public.is_platform_moderator()
  );

create or replace function public.guard_post_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_primary_role text;
  v_platform_role text;
  v_account_status text;
  v_require_approval boolean := false;
  v_is_comm_mod boolean := false;
  v_is_plat_mod boolean := false;
  v_is_mod boolean := false;
  v_is_author boolean := false;
  v_can_announce boolean := false;
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  select p.primary_role, p.platform_role, p.status
  into v_primary_role, v_platform_role, v_account_status
  from public.profiles p
  where p.id = v_uid;

  if v_account_status is distinct from 'active' then
    raise exception 'Active account required to publish or update posts.';
  end if;

  v_is_plat_mod := (v_platform_role in ('moderator', 'admin'));

  if tg_op = 'INSERT' then
    if new.author_id is distinct from v_uid then
      raise exception 'Posts must be authored by the authenticated user.';
    end if;

    if pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
      raise exception 'Post body cannot be empty.';
    end if;

    if new.moderation_status = 'removed' then
      raise exception 'Posts cannot be created with removed status.';
    end if;

    if new.community_id is null then
      if new.visibility = 'community' then
        raise exception 'Community visibility requires a community.';
      end if;
      if new.moderation_status is distinct from 'approved' then
        raise exception 'Non-community posts must start with approved moderation status.';
      end if;
    else
      if not exists (
        select 1 from public.communities c
        where c.id = new.community_id
      ) then
        raise exception 'Target community does not exist.';
      end if;

      if not public.is_active_community_member(new.community_id) then
        raise exception 'Active community membership is required to post in this community.';
      end if;

      v_is_comm_mod := public.is_community_mod_or_owner(new.community_id);

      select c.require_post_approval
      into v_require_approval
      from public.communities c
      where c.id = new.community_id;

      if coalesce(v_require_approval, false)
         and not (v_is_comm_mod or v_is_plat_mod) then
        new.moderation_status := 'pending';
      end if;
    end if;

    v_can_announce := (
      v_primary_role = 'mentor'
      or v_is_plat_mod
      or (new.community_id is not null and public.is_community_mod_or_owner(new.community_id))
    );

    if new.is_announcement and not v_can_announce then
      raise exception 'Only mentors, community moderators, or platform moderators can publish announcements.';
    end if;

    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.id is distinct from old.id
     or new.author_id is distinct from old.author_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Post identity, author, and creation timestamp cannot be changed.';
  end if;

  if new.community_id is distinct from old.community_id then
    raise exception 'Posts cannot be moved between communities.';
  end if;

  v_is_author := (old.author_id = v_uid);
  v_is_comm_mod := (old.community_id is not null and public.is_community_mod_or_owner(old.community_id));
  v_is_mod := (v_is_comm_mod or v_is_plat_mod);

  if not v_is_author and not v_is_mod then
    raise exception 'Unauthorized post update.';
  end if;

  -- Pure moderator (not the post author) can ONLY update moderation_status
  if v_is_mod and not v_is_author then
    if (pg_catalog.to_jsonb(new) - array['moderation_status', 'updated_at'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['moderation_status', 'updated_at']) then
      raise exception 'Moderators can only update post moderation status.';
    end if;

    if new.moderation_status not in ('approved', 'pending', 'removed') then
      raise exception 'Invalid moderation status.';
    end if;

    new.updated_at := now();
    return new;
  end if;

  -- Author updating their own post
  if old.moderation_status = 'removed' and not v_is_mod then
    raise exception 'Removed posts cannot be edited or restored by the author.';
  end if;

  if new.moderation_status is distinct from old.moderation_status and not v_is_mod then
    raise exception 'Authors cannot change post moderation status.';
  end if;

  v_can_announce := (
    v_primary_role = 'mentor'
    or v_is_plat_mod
    or v_is_comm_mod
  );

  if new.is_announcement is distinct from old.is_announcement
     and new.is_announcement = true
     and not v_can_announce then
    raise exception 'Only mentors, community moderators, or platform moderators can publish announcements.';
  end if;

  if new.visibility = 'community' and new.community_id is null then
    raise exception 'Community visibility requires a community.';
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
    raise exception 'Post body cannot be empty.';
  end if;

  if not v_is_mod
     and (pg_catalog.to_jsonb(new) - array['title', 'body', 'media_urls', 'topic_tags', 'visibility', 'is_announcement', 'updated_at'])
         is distinct from
         (pg_catalog.to_jsonb(old) - array['title', 'body', 'media_urls', 'topic_tags', 'visibility', 'is_announcement', 'updated_at']) then
    raise exception 'Unauthorized modification of protected post fields.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_post_write() from public, anon, authenticated;

drop trigger if exists trg_guard_post_write on public.posts;
create trigger trg_guard_post_write
  before insert or update on public.posts
  for each row execute function public.guard_post_write();

-- ----------------------------------------------------------------------------
-- 2. V-13: MESSAGING ACCEPTANCE, DECLINE & USER_BLOCKS CONTAINMENT
-- ----------------------------------------------------------------------------

drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages
  for select using (
    not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = messages.sender_id)
         or (b.blocker_id = messages.sender_id and b.blocked_id = auth.uid())
    )
    and (
      (
        conversation_id is not null
        and exists (
          select 1
          from public.conversations c
          join public.conversation_participants cp
            on cp.conversation_id = c.id
           and cp.user_id = auth.uid()
           and cp.request_status <> 'declined'
          where c.id = messages.conversation_id
            and (
              c.type = 'group'
              or (
                c.type = 'dm'
                and not exists (
                  select 1
                  from public.conversation_participants cp_peer
                  join public.user_blocks b
                    on (b.blocker_id = auth.uid() and b.blocked_id = cp_peer.user_id)
                    or (b.blocker_id = cp_peer.user_id and b.blocked_id = auth.uid())
                  where cp_peer.conversation_id = c.id
                    and cp_peer.user_id <> auth.uid()
                )
              )
            )
        )
      )
      or (
        community_id is not null
        and public.is_active_community_member(community_id)
      )
    )
  );

drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and (
      (
        conversation_id is not null
        and exists (
          select 1
          from public.conversations c
          join public.conversation_participants cp
            on cp.conversation_id = c.id
           and cp.user_id = auth.uid()
           and cp.request_status = 'accepted'
          where c.id = messages.conversation_id
            and (
              c.type = 'group'
              or (
                c.type = 'dm'
                and exists (
                  select 1
                  from public.conversation_participants cp_peer
                  where cp_peer.conversation_id = c.id
                    and cp_peer.user_id <> auth.uid()
                    and cp_peer.request_status = 'accepted'
                    and not exists (
                      select 1 from public.user_blocks b
                      where (b.blocker_id = auth.uid() and b.blocked_id = cp_peer.user_id)
                         or (b.blocker_id = cp_peer.user_id and b.blocked_id = auth.uid())
                    )
                )
              )
            )
        )
      )
      or (
        community_id is not null
        and public.is_active_community_member(community_id)
      )
    )
  );

create or replace function public.guard_message_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_conv_type text;
  v_peer_status text;
  v_peer_id uuid;
  v_is_trusted_dm_init boolean := private.is_trusted_internal_rpc('start_dm_conversation');
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null or new.sender_id is distinct from v_uid then
    raise exception 'Messages must be sent by the authenticated user.';
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
    raise exception 'Message body cannot be empty.';
  end if;

  if new.conversation_id is not null then
    select c.type
    into v_conv_type
    from public.conversations c
    where c.id = new.conversation_id;

    if v_conv_type is null then
      raise exception 'Conversation not found.';
    end if;

    if not exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = new.conversation_id
        and cp.user_id = v_uid
        and cp.request_status = 'accepted'
    ) then
      raise exception 'Accept the conversation invitation before sending messages.';
    end if;

    if v_conv_type = 'dm' then
      select cp_peer.user_id, cp_peer.request_status
      into v_peer_id, v_peer_status
      from public.conversation_participants cp_peer
      where cp_peer.conversation_id = new.conversation_id
        and cp_peer.user_id <> v_uid
      limit 1;

      if v_peer_id is null then
        raise exception 'Direct conversation recipient not found.';
      end if;

      if private.are_users_blocked(v_uid, v_peer_id) then
        raise exception 'Direct messages are unavailable between blocked accounts.';
      end if;

      if v_peer_status = 'declined' then
        raise exception 'This member declined your direct message request.';
      end if;

      if v_peer_status <> 'accepted' then
        if not v_is_trusted_dm_init then
          raise exception 'Wait for the recipient to accept your message request before sending messages.';
        end if;

        if exists (
          select 1 from public.messages m
          where m.conversation_id = new.conversation_id
        ) then
          raise exception 'Wait for the recipient to accept your message request before sending additional messages.';
        end if;
      end if;
    end if;

    return new;
  end if;

  if new.community_id is not null then
    if not public.is_active_community_member(new.community_id) then
      raise exception 'Active community membership is required to send messages in community chat.';
    end if;
    return new;
  end if;

  raise exception 'Message must belong to a conversation or community.';
end;
$$;

revoke all on function public.guard_message_insert() from public, anon, authenticated;

drop trigger if exists trg_guard_message_insert on public.messages;
create trigger trg_guard_message_insert
  before insert on public.messages
  for each row execute function public.guard_message_insert();

-- ----------------------------------------------------------------------------
-- 3. V-14: PROFILES, YOUTH SAFEGUARDS, DISCOVERABILITY & SENSITIVE FIELDS
-- ----------------------------------------------------------------------------

-- Update 002 handle_new_user to enforce safe search_path & minor privacy defaults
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
    false
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Replace 001 enforce_profile_guards with fail-closed context check, DOB immutability,
-- server-computed is_minor, and trusted delete_own_account support.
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

-- Sync minor privacy restrictions onto user_preferences when profile enters minor status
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
        dm_permission = case when dm_permission = 'everyone' then 'followers' else dm_permission end,
        discoverable_profile = false,
        updated_at = now()
      where user_id = new.id
        and (dm_permission = 'everyone' or discoverable_profile = true);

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

drop trigger if exists trg_sync_minor_user_preferences on public.profiles;
create trigger trg_sync_minor_user_preferences
  after insert or update of date_of_birth, is_minor on public.profiles
  for each row execute function public.sync_minor_user_preferences();

-- Guard user_preferences against direct Youth Safeguard bypasses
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

    if new.discoverable_profile = true then
      raise exception 'Youth Safeguard Mode requires minor profiles to remain non-discoverable.';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_user_preferences() from public, anon, authenticated;

drop trigger if exists trg_guard_user_preferences on public.user_preferences;
create trigger trg_guard_user_preferences
  before insert or update on public.user_preferences
  for each row execute function public.guard_user_preferences();

-- Update delete_own_account to authenticate soft-delete fallback through trusted RPC proof
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required to delete your account.';
  end if;

  begin
    delete from auth.users where id = v_uid;
  exception
    when foreign_key_violation then
      perform private.begin_trusted_rpc('delete_own_account');
      begin
        update public.profiles
        set
          status = 'deleted',
          display_name = 'Deleted Builder',
          first_name = '',
          last_name = '',
          bio = '',
          avatar_url = null,
          date_of_birth = null,
          onboarding_completed = false
        where id = v_uid;

        perform private.end_trusted_rpc();
      exception
        when others then
          perform private.end_trusted_rpc();
          raise;
      end;
  end;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;

-- Update 001/007/008 policies that previously queried profiles.platform_role or
-- profiles.is_minor directly as the client role so sensitive columns can be revoked.
drop policy if exists "reports_select_own_or_mod" on public.reports;
create policy "reports_select_own_or_mod" on public.reports
  for select using (
    auth.uid() = reporter_id
    or public.is_platform_moderator()
  );

drop policy if exists "reports_update_mod" on public.reports;
create policy "reports_update_mod" on public.reports
  for update
  using (public.is_platform_moderator())
  with check (public.is_platform_moderator());

drop policy if exists "support_tickets_select_own_or_mod" on public.support_tickets;
create policy "support_tickets_select_own_or_mod" on public.support_tickets
  for select using (
    auth.uid() = user_id
    or public.is_platform_moderator()
  );

drop policy if exists "cp_insert_safeguard" on public.conversation_participants;
create policy "cp_insert_safeguard" on public.conversation_participants
  for insert with check (
    (
      auth.uid() = user_id
      and role = 'admin'
      and request_status = 'accepted'
      and exists (
        select 1 from public.conversations c
        where c.id = conversation_id
          and c.type = 'group'
          and c.created_by = auth.uid()
      )
    )
    or public.can_invite_to_group(conversation_id, user_id)
  );

-- Enforce discoverable_profile on profiles RLS via SECURITY DEFINER helper
-- so column revokes (status) and owner-only user_preferences RLS work cleanly.
create or replace function public.can_view_profile(p_profile_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select p_profile_id is not null
  and (
    auth.uid() = p_profile_id
    or exists (
      select 1
      from public.profiles p
      where p.id = p_profile_id
        and p.status = 'active'
        and not private.are_users_blocked(auth.uid(), p.id)
        and (
          exists (
            select 1
            from public.user_preferences up
            where up.user_id = p.id
              and up.discoverable_profile = true
          )
          or (
            auth.uid() is not null
            and (
              public.is_platform_moderator()
              or exists (
                select 1 from public.follows f
                where (f.follower_id = auth.uid() and f.following_id = p.id)
                   or (f.follower_id = p.id and f.following_id = auth.uid())
              )
              or exists (
                select 1
                from public.community_memberships cm_me
                join public.community_memberships cm_other
                  on cm_other.community_id = cm_me.community_id
                where cm_me.user_id = auth.uid()
                  and cm_me.status = 'active'
                  and cm_other.user_id = p.id
                  and cm_other.status = 'active'
              )
              or exists (
                select 1
                from public.conversation_participants cp_me
                join public.conversation_participants cp_other
                  on cp_other.conversation_id = cp_me.conversation_id
                where cp_me.user_id = auth.uid()
                  and cp_me.request_status <> 'declined'
                  and cp_other.user_id = p.id
              )
              or exists (
                select 1
                from public.project_memberships pm_me
                join public.project_memberships pm_other
                  on pm_other.project_id = pm_me.project_id
                where pm_me.user_id = auth.uid()
                  and pm_other.user_id = p.id
              )
            )
          )
        )
    )
  );
$$;

revoke all on function public.can_view_profile(uuid) from public;
grant execute on function public.can_view_profile(uuid) to anon, authenticated;

drop policy if exists "profiles_select_active" on public.profiles;
create policy "profiles_select_active" on public.profiles
  for select using (public.can_view_profile(id));

-- Column-level restriction: prevent anon/authenticated REST clients from reading
-- sensitive fields (date_of_birth, first_name, last_name, is_minor, status) directly.
revoke select on public.profiles from anon, authenticated;
grant select (
  id,
  username,
  display_name,
  bio,
  avatar_url,
  primary_role,
  platform_role,
  onboarding_completed,
  created_at
) on public.profiles to anon, authenticated;

-- Dedicated self-profile RPC returning full own record strictly for auth.uid()
create or replace function public.get_own_profile()
returns table (
  id uuid,
  username text,
  first_name text,
  last_name text,
  display_name text,
  bio text,
  avatar_url text,
  date_of_birth date,
  is_minor boolean,
  primary_role text,
  platform_role text,
  onboarding_completed boolean,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select
    p.id,
    p.username,
    p.first_name,
    p.last_name,
    p.display_name,
    p.bio,
    p.avatar_url,
    p.date_of_birth,
    p.is_minor,
    p.primary_role,
    p.platform_role,
    p.onboarding_completed,
    p.status,
    p.created_at,
    p.updated_at
  from public.profiles p
  where auth.uid() is not null
    and p.id = auth.uid();
$$;

revoke all on function public.get_own_profile() from public, anon;
grant execute on function public.get_own_profile() to authenticated;

-- Safe username availability check without leaking private profile rows
create or replace function public.is_username_available(p_username text)
returns boolean
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
declare
  v_clean text := pg_catalog.btrim(coalesce(p_username, ''));
begin
  if v_clean !~ '^[a-zA-Z0-9_]{3,20}$' then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles p
    where pg_catalog.lower(p.username) = pg_catalog.lower(v_clean)
      and p.id is distinct from auth.uid()
  );
end;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

-- Safe Discover / Suggested Creators RPC strictly respecting discoverable_profile,
-- minor safeguards, active status, and user_blocks.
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
    and p.is_minor = false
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

-- ----------------------------------------------------------------------------
-- 4. V-15: COMMENTS TARGET VISIBILITY, LOCK CHECKS, BLOCKS & MODERATION
-- ----------------------------------------------------------------------------

create or replace function public.can_view_comment_target(
  p_target_type text,
  p_target_id uuid
)
returns boolean
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if p_target_type is null or p_target_id is null then
    return false;
  end if;

  if p_target_type = 'post' then
    return exists (
      select 1
      from public.posts p
      left join public.communities c on c.id = p.community_id
      where p.id = p_target_id
        and not private.are_users_blocked(v_uid, p.author_id)
        and (
          (
            p.moderation_status = 'approved'
            and (
              p.author_id = v_uid
              or (
                (p.community_id is null or coalesce(c.is_private, false) = false or public.is_active_community_member(p.community_id))
                and (
                  p.visibility = 'public'
                  or (
                    p.visibility = 'followers'
                    and v_uid is not null
                    and exists (
                      select 1 from public.follows f
                      where f.follower_id = v_uid and f.following_id = p.author_id
                    )
                  )
                  or (
                    p.visibility = 'community'
                    and p.community_id is not null
                    and public.is_active_community_member(p.community_id)
                  )
                )
              )
            )
          )
          or (p.community_id is not null and public.is_community_mod_or_owner(p.community_id))
          or public.is_platform_moderator()
        )
    );
  elsif p_target_type = 'video' then
    return exists (
      select 1
      from public.videos v
      where v.id = p_target_id
        and (v.is_published = true or v.creator_id = v_uid)
        and not private.are_users_blocked(v_uid, v.creator_id)
    );
  elsif p_target_type = 'discussion' then
    return exists (
      select 1
      from public.community_discussions cd
      join public.communities c on c.id = cd.community_id
      where cd.id = p_target_id
        and (
          c.is_private = false
          or c.created_by = v_uid
          or public.is_active_community_member(c.id)
        )
        and not private.are_users_blocked(v_uid, cd.author_id)
    );
  elsif p_target_type = 'project' then
    return exists (
      select 1
      from public.projects pr
      where pr.id = p_target_id
        and (
          pr.visibility = 'public'
          or pr.owner_id = v_uid
          or public.is_project_member(pr.id, v_uid)
        )
        and not private.are_users_blocked(v_uid, pr.owner_id)
    );
  end if;

  return false;
end;
$$;

revoke all on function public.can_view_comment_target(text, uuid) from public;
grant execute on function public.can_view_comment_target(text, uuid) to anon, authenticated;

create or replace function public.can_comment_on_target(
  p_target_type text,
  p_target_id uuid
)
returns boolean
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_target_type is null or p_target_id is null then
    return false;
  end if;

  if p_target_type = 'post' then
    return exists (
      select 1
      from public.posts p
      where p.id = p_target_id
        and p.moderation_status = 'approved'
        and not private.are_users_blocked(v_uid, p.author_id)
        and (
          (
            p.community_id is not null
            and public.is_active_community_member(p.community_id)
          )
          or (
            p.community_id is null
            and (
              p.visibility = 'public'
              or p.author_id = v_uid
              or (
                p.visibility = 'followers'
                and exists (
                  select 1 from public.follows f
                  where f.follower_id = v_uid and f.following_id = p.author_id
                )
              )
            )
          )
        )
    );
  elsif p_target_type = 'video' then
    return exists (
      select 1
      from public.videos v
      where v.id = p_target_id
        and (v.is_published = true or v.creator_id = v_uid)
        and not private.are_users_blocked(v_uid, v.creator_id)
    );
  elsif p_target_type = 'discussion' then
    return exists (
      select 1
      from public.community_discussions cd
      where cd.id = p_target_id
        and cd.is_locked = false
        and public.is_active_community_member(cd.community_id)
        and not private.are_users_blocked(v_uid, cd.author_id)
    );
  elsif p_target_type = 'project' then
    return exists (
      select 1
      from public.projects pr
      where pr.id = p_target_id
        and (
          pr.visibility = 'public'
          or pr.owner_id = v_uid
          or public.is_project_member(pr.id, v_uid)
        )
        and not private.are_users_blocked(v_uid, pr.owner_id)
    );
  end if;

  return false;
end;
$$;

revoke all on function public.can_comment_on_target(text, uuid) from public;
grant execute on function public.can_comment_on_target(text, uuid) to authenticated;

create or replace function public.is_comment_moderator(
  p_target_type text,
  p_target_id uuid
)
returns boolean
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;

  if public.is_platform_moderator() then
    return true;
  end if;

  if p_target_type = 'post' then
    return exists (
      select 1 from public.posts p
      where p.id = p_target_id
        and p.community_id is not null
        and public.is_community_mod_or_owner(p.community_id)
    );
  elsif p_target_type = 'discussion' then
    return exists (
      select 1 from public.community_discussions cd
      where cd.id = p_target_id
        and public.is_community_mod_or_owner(cd.community_id)
    );
  end if;

  return false;
end;
$$;

revoke all on function public.is_comment_moderator(text, uuid) from public;
grant execute on function public.is_comment_moderator(text, uuid) to authenticated;

drop policy if exists "comments_select_visible" on public.comments;
create policy "comments_select_visible" on public.comments
  for select using (
    (
      moderation_status = 'approved'
      or author_id = auth.uid()
      or public.is_comment_moderator(target_type, target_id)
    )
    and public.can_view_comment_target(target_type, target_id)
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = comments.author_id)
         or (b.blocker_id = comments.author_id and b.blocked_id = auth.uid())
    )
  );

drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own" on public.comments
  for insert with check (
    auth.uid() = author_id
    and moderation_status = 'approved'
    and public.can_comment_on_target(target_type, target_id)
  );

drop policy if exists "comments_update_own" on public.comments;
create policy "comments_update_own" on public.comments
  for update
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

drop policy if exists "comments_mod_update" on public.comments;
create policy "comments_mod_update" on public.comments
  for update
  using (public.is_comment_moderator(target_type, target_id))
  with check (public.is_comment_moderator(target_type, target_id));

create or replace function public.guard_comment_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_mod boolean := false;
  v_is_author boolean := false;
  v_parent_author uuid;
  v_parent_status text;
  v_parent_type text;
  v_parent_target uuid;
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if tg_op = 'INSERT' then
    if new.author_id is distinct from v_uid then
      raise exception 'Comments must be authored by the authenticated user.';
    end if;

    if pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
      raise exception 'Comment body cannot be empty.';
    end if;

    if new.moderation_status is distinct from 'approved' then
      raise exception 'New comments must start with approved status.';
    end if;

    if not public.can_comment_on_target(new.target_type, new.target_id) then
      raise exception 'You are not authorized to comment on this content.';
    end if;

    if new.parent_id is not null then
      select c.author_id, c.moderation_status, c.target_type, c.target_id
      into v_parent_author, v_parent_status, v_parent_type, v_parent_target
      from public.comments c
      where c.id = new.parent_id;

      if v_parent_author is null
         or v_parent_status <> 'approved'
         or v_parent_type is distinct from new.target_type
         or v_parent_target is distinct from new.target_id then
        raise exception 'Parent comment is unavailable for replies.';
      end if;

      if private.are_users_blocked(v_uid, v_parent_author) then
        raise exception 'Replies are unavailable between blocked accounts.';
      end if;
    end if;

    new.created_at := now();
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.id is distinct from old.id
     or new.author_id is distinct from old.author_id
     or new.target_type is distinct from old.target_type
     or new.target_id is distinct from old.target_id
     or new.parent_id is distinct from old.parent_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Comment identity, target, author, and timestamp cannot be changed.';
  end if;

  v_is_author := (old.author_id = v_uid);
  v_is_mod := public.is_comment_moderator(old.target_type, old.target_id);

  if not v_is_author and not v_is_mod then
    raise exception 'Unauthorized comment update.';
  end if;

  if v_is_mod and not v_is_author then
    if (pg_catalog.to_jsonb(new) - array['moderation_status'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['moderation_status']) then
      raise exception 'Moderators can only update comment moderation status.';
    end if;

    if new.moderation_status not in ('approved', 'removed') then
      raise exception 'Invalid comment moderation status.';
    end if;

    return new;
  end if;

  if old.moderation_status = 'removed' and not v_is_mod then
    raise exception 'Removed comments cannot be edited or restored by the author.';
  end if;

  if new.moderation_status is distinct from old.moderation_status and not v_is_mod then
    raise exception 'Authors cannot change comment moderation status.';
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
    raise exception 'Comment body cannot be empty.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_comment_write() from public, anon, authenticated;

drop trigger if exists trg_guard_comment_write on public.comments;
create trigger trg_guard_comment_write
  before insert or update on public.comments
  for each row execute function public.guard_comment_write();

-- ----------------------------------------------------------------------------
-- 5. V-16: COMMUNITY MEMBERSHIPS PRIVACY & SAFE MEMBER COUNTS
-- ----------------------------------------------------------------------------

drop policy if exists "community_memberships_select" on public.community_memberships;
create policy "community_memberships_select" on public.community_memberships
  for select using (
    auth.uid() = user_id
    or public.is_community_mod_or_owner(community_id)
    or (
      auth.uid() is not null
      and status = 'active'
      and (
        public.is_active_community_member(community_id)
        or exists (
          select 1 from public.communities c
          where c.id = community_memberships.community_id
            and c.is_private = false
        )
      )
    )
  );

create or replace function public.get_community_member_counts(
  p_community_ids uuid[] default null
)
returns table (
  community_id uuid,
  active_count bigint
)
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select
    c.id as community_id,
    count(cm.user_id)::bigint as active_count
  from public.communities c
  left join public.community_memberships cm
    on cm.community_id = c.id
   and cm.status = 'active'
  where (p_community_ids is null or c.id = any(p_community_ids))
    and (
      c.is_private = false
      or c.created_by = auth.uid()
      or public.is_active_community_member(c.id)
    )
  group by c.id;
$$;

revoke all on function public.get_community_member_counts(uuid[]) from public;
grant execute on function public.get_community_member_counts(uuid[]) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. V-21: COMMUNITY DISCUSSIONS & FOLLOWS CONTAINMENT
-- ----------------------------------------------------------------------------

drop policy if exists "discussions_insert_member" on public.community_discussions;
create policy "discussions_insert_member" on public.community_discussions
  for insert with check (
    auth.uid() = author_id
    and public.is_active_community_member(community_id)
    and (
      (is_pinned = false and is_locked = false)
      or public.is_community_mod_or_owner(community_id)
    )
  );

drop policy if exists "discussions_update_author_or_mod" on public.community_discussions;
create policy "discussions_update_author_or_mod" on public.community_discussions
  for update
  using (
    auth.uid() = author_id
    or public.is_community_mod_or_owner(community_id)
  )
  with check (
    auth.uid() = author_id
    or public.is_community_mod_or_owner(community_id)
  );

create or replace function public.guard_discussion_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_mod boolean := false;
  v_is_author boolean := false;
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if tg_op = 'INSERT' then
    if new.author_id is distinct from v_uid then
      raise exception 'Discussions must be authored by the authenticated user.';
    end if;

    if not public.is_active_community_member(new.community_id) then
      raise exception 'Active community membership is required to start a discussion.';
    end if;

    if pg_catalog.length(pg_catalog.btrim(coalesce(new.title, ''))) = 0
       or pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
      raise exception 'Discussion title and body cannot be empty.';
    end if;

    if (new.is_pinned or new.is_locked)
       and not public.is_community_mod_or_owner(new.community_id) then
      raise exception 'Only community moderators or owners can pin or lock discussions.';
    end if;

    new.created_at := now();
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.id is distinct from old.id
     or new.community_id is distinct from old.community_id
     or new.author_id is distinct from old.author_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Discussion identity, community, author, and timestamp cannot be changed.';
  end if;

  v_is_mod := public.is_community_mod_or_owner(old.community_id);
  v_is_author := (old.author_id = v_uid);

  if not v_is_mod and not v_is_author then
    raise exception 'Unauthorized discussion update.';
  end if;

  if v_is_mod and not v_is_author then
    if (pg_catalog.to_jsonb(new) - array['is_pinned', 'is_locked'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['is_pinned', 'is_locked']) then
      raise exception 'Moderators can only pin or lock another member''s discussion.';
    end if;
    return new;
  end if;

  if old.is_locked and not v_is_mod then
    raise exception 'Locked discussions cannot be edited.';
  end if;

  if (new.is_pinned is distinct from old.is_pinned or new.is_locked is distinct from old.is_locked)
     and not v_is_mod then
    raise exception 'Only community moderators or owners can pin or lock discussions.';
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(new.title, ''))) = 0
     or pg_catalog.length(pg_catalog.btrim(coalesce(new.body, ''))) = 0 then
    raise exception 'Discussion title and body cannot be empty.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_discussion_write() from public, anon, authenticated;

drop trigger if exists trg_guard_discussion_write on public.community_discussions;
create trigger trg_guard_discussion_write
  before insert or update on public.community_discussions
  for each row execute function public.guard_discussion_write();

-- Follows: block bidirectional user_blocks & inactive targets
create or replace function public.can_follow_user(p_target_uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and p_target_uid is not null
  and auth.uid() <> p_target_uid
  and exists (
    select 1 from public.profiles p
    where p.id = p_target_uid and p.status = 'active'
  )
  and not private.are_users_blocked(auth.uid(), p_target_uid);
$$;

revoke all on function public.can_follow_user(uuid) from public;
grant execute on function public.can_follow_user(uuid) to authenticated;

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own" on public.follows
  for insert with check (
    auth.uid() = follower_id
    and public.can_follow_user(following_id)
  );

create or replace function public.cleanup_follows_on_block()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and following_id = new.blocked_id)
     or (follower_id = new.blocked_id and following_id = new.blocker_id);
  return new;
end;
$$;

revoke all on function public.cleanup_follows_on_block() from public, anon, authenticated;

drop trigger if exists trg_cleanup_follows_on_block on public.user_blocks;
create trigger trg_cleanup_follows_on_block
  after insert on public.user_blocks
  for each row execute function public.cleanup_follows_on_block();

-- ----------------------------------------------------------------------------
-- 7. V-22: MODERATION ACTIONS SERVER-SIDE AUTHORIZATION & COMMUNITY AUDIT
-- ----------------------------------------------------------------------------

drop policy if exists "moderation_actions_select_mod" on public.moderation_actions;
create policy "moderation_actions_select_mod" on public.moderation_actions
  for select using (
    public.is_platform_moderator()
    or (
      target_type = 'post'
      and exists (
        select 1 from public.posts p
        where p.id = moderation_actions.target_id
          and p.community_id is not null
          and public.is_community_mod_or_owner(p.community_id)
      )
    )
  );

drop policy if exists "moderation_actions_insert_mod" on public.moderation_actions;
create policy "moderation_actions_insert_mod" on public.moderation_actions
  for insert with check (
    auth.uid() = moderator_id
    and (
      public.is_platform_moderator()
      or (
        report_id is null
        and target_type = 'post'
        and action in ('approve', 'remove')
        and exists (
          select 1 from public.posts p
          where p.id = moderation_actions.target_id
            and p.community_id is not null
            and public.is_community_mod_or_owner(p.community_id)
        )
      )
    )
  );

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

  if public.is_platform_moderator() then
    if new.report_id is not null and not exists (
      select 1 from public.reports r where r.id = new.report_id
    ) then
      raise exception 'Referenced report does not exist.';
    end if;
    new.created_at := now();
    return new;
  end if;

  if new.report_id is null
     and new.target_type = 'post'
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

drop trigger if exists trg_guard_moderation_action_insert on public.moderation_actions;
create trigger trg_guard_moderation_action_insert
  before insert on public.moderation_actions
  for each row execute function public.guard_moderation_action_insert();
