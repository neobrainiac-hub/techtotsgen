-- ============================================================================
-- TechTotsGen — Migration 011: Least-Privilege Grants, RLS Cycle Containment
--                              & Caller-Bound Block Visibility Enforcement
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 010 without modifying history.
--   * Reuses private.are_users_blocked(uuid, uuid) and
--     public.is_active_community_member(uuid) / public.is_community_mod_or_owner(uuid)
--     / public.is_platform_moderator() / public.is_comment_moderator(text, uuid)
--     / public.can_view_comment_target(text, uuid) from Migrations 008–010.
--   * Breaks 42P17 RLS recursion across communities, community_memberships,
--     community_discussions, and posts using SECURITY DEFINER helpers with
--     explicit search_path = pg_catalog, public.
--   * Replaces inline public.user_blocks RLS subqueries in posts, comments,
--     and messages policies with public.is_blocked_with(uuid) so:
--       1. Anonymous visitors never trigger 42501 permission denied on user_blocks.
--       2. Both forward and reverse blocks are enforced despite user_blocks
--          having blocker-only SELECT RLS.
--   * Establishes explicit least-privilege GRANTs across all 44 public tables
--     while preserving Migration 009's column-scoped SELECT on public.profiles.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CALLER-BOUND SECURITY DEFINER HELPERS (ANTI-CYCLE & BIDIRECTIONAL BLOCKS)
-- ----------------------------------------------------------------------------

create or replace function public.is_blocked_with(p_other_uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
    and p_other_uid is not null
    and private.are_users_blocked(auth.uid(), p_other_uid);
$$;

revoke all on function public.is_blocked_with(uuid) from public;
grant execute on function public.is_blocked_with(uuid) to anon, authenticated;

create or replace function public.is_public_community(p_community_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select p_community_id is not null
    and exists (
      select 1
      from public.communities c
      where c.id = p_community_id
        and c.is_private = false
    );
$$;

revoke all on function public.is_public_community(uuid) from public;
grant execute on function public.is_public_community(uuid) to anon, authenticated;

create or replace function public.can_view_community(p_community_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select p_community_id is not null
    and exists (
      select 1
      from public.communities c
      where c.id = p_community_id
        and (
          c.is_private = false
          or (
            auth.uid() is not null
            and (
              c.created_by = auth.uid()
              or public.is_active_community_member(c.id)
            )
          )
        )
    );
$$;

revoke all on function public.can_view_community(uuid) from public;
grant execute on function public.can_view_community(uuid) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. BREAK RLS RECURSION (COMMUNITIES <-> MEMBERSHIPS <-> DISCUSSIONS / POSTS)
-- ----------------------------------------------------------------------------

drop policy if exists "communities_select_visible" on public.communities;
create policy "communities_select_visible" on public.communities
  for select using (
    is_private = false
    or (
      auth.uid() is not null
      and (
        created_by = auth.uid()
        or public.is_active_community_member(id)
      )
    )
  );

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
        or public.is_public_community(community_id)
      )
    )
  );

drop policy if exists "discussions_select_visible" on public.community_discussions;
create policy "discussions_select_visible" on public.community_discussions
  for select using (
    public.can_view_community(community_id)
    and not public.is_blocked_with(author_id)
  );

-- ----------------------------------------------------------------------------
-- 3. REPLACE INLINE USER_BLOCKS & COMMUNITIES SUBQUERIES IN CONTENT POLICIES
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
              or public.can_view_community(community_id)
            )
            and (
              visibility = 'public'
              or (
                visibility = 'followers'
                and auth.uid() is not null
                and exists (
                  select 1
                  from public.follows f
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
    and not public.is_blocked_with(author_id)
  );

drop policy if exists "comments_select_visible" on public.comments;
create policy "comments_select_visible" on public.comments
  for select using (
    (
      moderation_status = 'approved'
      or author_id = auth.uid()
      or public.is_comment_moderator(target_type, target_id)
    )
    and public.can_view_comment_target(target_type, target_id)
    and not public.is_blocked_with(author_id)
  );

drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages
  for select using (
    not public.is_blocked_with(sender_id)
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
                  where cp_peer.conversation_id = c.id
                    and cp_peer.user_id <> auth.uid()
                    and public.is_blocked_with(cp_peer.user_id)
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
                    and not public.is_blocked_with(cp_peer.user_id)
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

-- ----------------------------------------------------------------------------
-- 4. LEAST-PRIVILEGE POSTGRESQL SCHEMA, SEQUENCE & TABLE GRANTS (44 TABLES)
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Reset any stale or missing table privileges cleanly for client roles
revoke all on all tables in schema public from anon, authenticated;

-- 4A. Public read-only reference catalogs (writes managed by service/migrations only)
grant select on
  public.interests,
  public.games,
  public.achievements,
  public.bible_reading_plans
to anon, authenticated;

-- 4B. Profiles: preserve Migration 009 column-scoped SELECT + allow authenticated
-- INSERT/UPDATE (enforced by profiles_insert_own, profiles_update_own, and
-- enforce_profile_guards trigger)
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
grant insert, update on public.profiles to authenticated;

-- 4C. Publicly readable social, watch, arcade, project & resource tables
grant select on
  public.follows,
  public.communities,
  public.posts,
  public.community_discussions,
  public.comments,
  public.reactions,
  public.videos,
  public.playlists,
  public.playlist_items,
  public.live_sessions,
  public.live_session_participants,
  public.live_session_messages,
  public.events,
  public.game_scores,
  public.user_achievements,
  public.arcade_lobbies,
  public.arcade_lobby_players,
  public.projects,
  public.project_memberships,
  public.project_milestones,
  public.project_submissions,
  public.resources
to anon, authenticated;

-- Authenticated writes for public-readable tables matching active RLS & triggers
grant insert, update, delete on
  public.posts,
  public.comments,
  public.reactions,
  public.videos,
  public.playlists,
  public.playlist_items,
  public.live_sessions,
  public.live_session_participants,
  public.events,
  public.arcade_lobbies,
  public.arcade_lobby_players,
  public.projects,
  public.project_milestones,
  public.resources
to authenticated;

grant insert, update on
  public.communities,
  public.community_discussions,
  public.project_submissions
to authenticated;

grant insert, delete on
  public.follows,
  public.project_memberships
to authenticated;

grant insert on
  public.live_session_messages,
  public.game_scores,
  public.user_achievements
to authenticated;

-- 4D. Authenticated-only private, membership & transactional tables (zero anon grants)
grant select, insert, update, delete on
  public.community_memberships,
  public.saved_items,
  public.notifications,
  public.bible_bookmarks,
  public.bible_notes
to authenticated;

grant select, insert, update on
  public.user_preferences,
  public.conversations,
  public.conversation_participants,
  public.user_reading_progress,
  public.support_tickets
to authenticated;

grant select, insert, delete on
  public.user_interests,
  public.user_blocks,
  public.bible_history
to authenticated;

grant select, insert on
  public.messages,
  public.reports,
  public.moderation_actions
to authenticated;

-- event_registrations: read-only to authenticated; all writes strictly go
-- through register_for_event() and cancel_event_registration() SECURITY DEFINER RPCs
grant select on public.event_registrations to authenticated;
