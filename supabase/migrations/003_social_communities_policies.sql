-- ============================================================================
-- TechTotsGen — Phase 5 Social Feed, Discover, Communities & Media Policies
-- ============================================================================

-- 1. Schema extensions for Community chat channels & moderation settings
alter table public.communities
  add column if not exists require_post_approval boolean not null default false;

alter table public.messages
  add column if not exists channel_name text not null default 'general';

create index if not exists idx_messages_community_channel
  on public.messages (community_id, channel_name, created_at asc);

-- 2. Automatically enroll community creator as 'owner' in community_memberships
create or replace function public.handle_new_community()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.community_memberships (community_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active')
  on conflict (community_id, user_id) do update set
    role = 'owner',
    status = 'active';
  return new;
end;
$$;

drop trigger if exists on_community_created on public.communities;
create trigger on_community_created
after insert on public.communities
for each row execute function public.handle_new_community();

-- 3. Expand posts visibility & community moderation policies
drop policy if exists "posts_select_visible" on public.posts;
create policy "posts_select_visible" on public.posts
  for select using (
    (
      moderation_status = 'approved'
      and (
        visibility = 'public'
        or author_id = auth.uid()
        or (
          visibility = 'followers'
          and exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.following_id = posts.author_id
          )
        )
        or (
          visibility = 'community'
          and community_id is not null
          and exists (
            select 1 from public.community_memberships cm
            where cm.community_id = posts.community_id
              and cm.user_id = auth.uid()
              and cm.status = 'active'
          )
        )
      )
    )
    or (
      community_id is not null
      and exists (
        select 1 from public.community_memberships cm
        where cm.community_id = posts.community_id
          and cm.user_id = auth.uid()
          and cm.role in ('owner', 'moderator')
          and cm.status = 'active'
      )
    )
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = posts.author_id)
         or (b.blocker_id = posts.author_id and b.blocked_id = auth.uid())
    )
  );

drop policy if exists "posts_mod_update" on public.posts;
create policy "posts_mod_update" on public.posts
  for update using (
    community_id is not null
    and exists (
      select 1 from public.community_memberships cm
      where cm.community_id = posts.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'moderator')
        and cm.status = 'active'
    )
  );

-- 4. Comments RLS policies
drop policy if exists "comments_select_visible" on public.comments;
create policy "comments_select_visible" on public.comments
  for select using (
    moderation_status = 'approved'
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = comments.author_id)
         or (b.blocker_id = comments.author_id and b.blocked_id = auth.uid())
    )
  );

drop policy if exists "comments_insert_own" on public.comments;
create policy "comments_insert_own" on public.comments
  for insert with check (auth.uid() = author_id);

drop policy if exists "comments_update_own" on public.comments;
create policy "comments_update_own" on public.comments
  for update using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "comments_delete_own" on public.comments;
create policy "comments_delete_own" on public.comments
  for delete using (auth.uid() = author_id);

-- 5. Reactions RLS policies
drop policy if exists "reactions_public_read" on public.reactions;
create policy "reactions_public_read" on public.reactions
  for select using (true);

drop policy if exists "reactions_manage_own" on public.reactions;
create policy "reactions_manage_own" on public.reactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 6. Communities management, discussions & memberships policies
drop policy if exists "communities_update_owner_mod" on public.communities;
create policy "communities_update_owner_mod" on public.communities
  for update using (
    created_by = auth.uid()
    or exists (
      select 1 from public.community_memberships cm
      where cm.community_id = communities.id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'moderator')
        and cm.status = 'active'
    )
  );

drop policy if exists "community_memberships_mod_update" on public.community_memberships;
create policy "community_memberships_mod_update" on public.community_memberships
  for update using (
    exists (
      select 1 from public.community_memberships cm
      where cm.community_id = community_memberships.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'moderator')
        and cm.status = 'active'
    )
  );

drop policy if exists "discussions_select_visible" on public.community_discussions;
create policy "discussions_select_visible" on public.community_discussions
  for select using (
    exists (
      select 1 from public.communities c
      where c.id = community_discussions.community_id
        and (
          c.is_private = false
          or c.created_by = auth.uid()
          or exists (
            select 1 from public.community_memberships cm
            where cm.community_id = c.id
              and cm.user_id = auth.uid()
              and cm.status = 'active'
          )
        )
    )
  );

drop policy if exists "discussions_insert_member" on public.community_discussions;
create policy "discussions_insert_member" on public.community_discussions
  for insert with check (
    auth.uid() = author_id
    and exists (
      select 1 from public.community_memberships cm
      where cm.community_id = community_discussions.community_id
        and cm.user_id = auth.uid()
        and cm.status = 'active'
    )
  );

drop policy if exists "discussions_update_author_or_mod" on public.community_discussions;
create policy "discussions_update_author_or_mod" on public.community_discussions
  for update using (
    auth.uid() = author_id
    or exists (
      select 1 from public.community_memberships cm
      where cm.community_id = community_discussions.community_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'moderator')
        and cm.status = 'active'
    )
  );

-- 7. Community & conversation message insertion RLS
drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and (
      (
        conversation_id is not null
        and exists (
          select 1 from public.conversation_participants cp
          where cp.conversation_id = messages.conversation_id
            and cp.user_id = auth.uid()
            and cp.request_status = 'accepted'
        )
      )
      or (
        community_id is not null
        and exists (
          select 1 from public.community_memberships cm
          where cm.community_id = messages.community_id
            and cm.user_id = auth.uid()
            and cm.status = 'active'
        )
      )
    )
  );

-- 8. Moderation actions audit policies
drop policy if exists "moderation_actions_select_mod" on public.moderation_actions;
create policy "moderation_actions_select_mod" on public.moderation_actions
  for select using (
    auth.uid() = moderator_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.platform_role in ('moderator', 'admin')
    )
  );

drop policy if exists "moderation_actions_insert_mod" on public.moderation_actions;
create policy "moderation_actions_insert_mod" on public.moderation_actions
  for insert with check (auth.uid() = moderator_id);

-- 9. Post Media Storage Bucket & Policies
insert into storage.buckets (id, name, public)
values ('post-media', 'post-media', true)
on conflict (id) do update set public = true;

drop policy if exists "post_media_public_read" on storage.objects;
create policy "post_media_public_read" on storage.objects
  for select using (bucket_id = 'post-media');

drop policy if exists "post_media_authenticated_upload_own" on storage.objects;
create policy "post_media_authenticated_upload_own" on storage.objects
  for insert with check (
    bucket_id = 'post-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "post_media_authenticated_update_own" on storage.objects;
create policy "post_media_authenticated_update_own" on storage.objects
  for update using (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "post_media_authenticated_delete_own" on storage.objects;
create policy "post_media_authenticated_delete_own" on storage.objects
  for delete using (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 10. Realtime Publication for Live Community Chat & Feed Updates
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.posts;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
