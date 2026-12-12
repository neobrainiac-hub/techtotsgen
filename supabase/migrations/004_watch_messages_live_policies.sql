-- ============================================================================
-- TechTotsGen — Phase 6 Watch, Messaging & Live Classrooms Policies & Storage
-- ============================================================================

-- 1. Helper to avoid self-referencing RLS recursion on conversation_participants
create or replace function public.is_conversation_member(conv_id uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = conv_id and cp.user_id = uid
  );
$$;

-- 2. Watch: Videos, Playlists & Playlist Items RLS
drop policy if exists "videos_select_visible" on public.videos;
create policy "videos_select_visible" on public.videos
  for select using (is_published = true or auth.uid() = creator_id);

drop policy if exists "videos_insert_own" on public.videos;
create policy "videos_insert_own" on public.videos
  for insert with check (auth.uid() = creator_id);

drop policy if exists "videos_update_own" on public.videos;
create policy "videos_update_own" on public.videos
  for update using (auth.uid() = creator_id) with check (auth.uid() = creator_id);

drop policy if exists "videos_delete_own" on public.videos;
create policy "videos_delete_own" on public.videos
  for delete using (auth.uid() = creator_id);

drop policy if exists "playlists_select_visible" on public.playlists;
create policy "playlists_select_visible" on public.playlists
  for select using (is_public = true or auth.uid() = owner_id);

drop policy if exists "playlists_manage_own" on public.playlists;
create policy "playlists_manage_own" on public.playlists
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "playlist_items_select_visible" on public.playlist_items;
create policy "playlist_items_select_visible" on public.playlist_items
  for select using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_items.playlist_id
        and (p.is_public = true or p.owner_id = auth.uid())
    )
  );

drop policy if exists "playlist_items_manage_own" on public.playlist_items;
create policy "playlist_items_manage_own" on public.playlist_items
  for all using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_items.playlist_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_items.playlist_id and p.owner_id = auth.uid()
    )
  );

-- 3. Messaging: Group settings columns & RLS policies
alter table public.conversations
  add column if not exists pinned_notice text,
  add column if not exists require_invite_approval boolean not null default true;

alter table public.conversation_participants
  add column if not exists is_muted boolean not null default false;

drop policy if exists "conversations_select_member" on public.conversations;
create policy "conversations_select_member" on public.conversations
  for select using (
    created_by = auth.uid()
    or public.is_conversation_member(id, auth.uid())
  );

drop policy if exists "conversations_insert_own" on public.conversations;
create policy "conversations_insert_own" on public.conversations
  for insert with check (auth.uid() = created_by);

drop policy if exists "conversations_update_admin" on public.conversations;
create policy "conversations_update_admin" on public.conversations
  for update using (
    created_by = auth.uid()
    or exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = conversations.id
        and cp.user_id = auth.uid()
        and cp.role = 'admin'
    )
  );

drop policy if exists "cp_select_member" on public.conversation_participants;
create policy "cp_select_member" on public.conversation_participants
  for select using (
    user_id = auth.uid()
    or public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists "cp_update_own" on public.conversation_participants;
create policy "cp_update_own" on public.conversation_participants
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 4. Live Classrooms: Sessions, Participants & Classroom Chat
create table if not exists public.live_session_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_live_messages_session
  on public.live_session_messages (session_id, created_at asc);

alter table public.live_session_messages enable row level security;

drop policy if exists "live_sessions_public_read" on public.live_sessions;
create policy "live_sessions_public_read" on public.live_sessions
  for select using (true);

drop policy if exists "live_sessions_insert_own" on public.live_sessions;
create policy "live_sessions_insert_own" on public.live_sessions
  for insert with check (auth.uid() = host_id);

drop policy if exists "live_sessions_update_own" on public.live_sessions;
create policy "live_sessions_update_own" on public.live_sessions
  for update using (auth.uid() = host_id) with check (auth.uid() = host_id);

drop policy if exists "live_sessions_delete_own" on public.live_sessions;
create policy "live_sessions_delete_own" on public.live_sessions
  for delete using (auth.uid() = host_id);

drop policy if exists "live_participants_public_read" on public.live_session_participants;
create policy "live_participants_public_read" on public.live_session_participants
  for select using (true);

drop policy if exists "live_participants_insert_own" on public.live_session_participants;
create policy "live_participants_insert_own" on public.live_session_participants
  for insert with check (auth.uid() = user_id);

drop policy if exists "live_participants_update_own" on public.live_session_participants;
create policy "live_participants_update_own" on public.live_session_participants
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "live_participants_delete_own" on public.live_session_participants;
create policy "live_participants_delete_own" on public.live_session_participants
  for delete using (auth.uid() = user_id);

drop policy if exists "live_messages_public_read" on public.live_session_messages;
create policy "live_messages_public_read" on public.live_session_messages
  for select using (true);

drop policy if exists "live_messages_insert_own" on public.live_session_messages;
create policy "live_messages_insert_own" on public.live_session_messages
  for insert with check (auth.uid() = sender_id);

-- 5. Storage Bucket & Policies for Watch Media (Videos & Thumbnails)
insert into storage.buckets (id, name, public)
values ('watch-media', 'watch-media', true)
on conflict (id) do update set public = true;

drop policy if exists "watch_media_public_read" on storage.objects;
create policy "watch_media_public_read" on storage.objects
  for select using (bucket_id = 'watch-media');

drop policy if exists "watch_media_authenticated_upload_own" on storage.objects;
create policy "watch_media_authenticated_upload_own" on storage.objects
  for insert with check (
    bucket_id = 'watch-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "watch_media_authenticated_update_own" on storage.objects;
create policy "watch_media_authenticated_update_own" on storage.objects
  for update using (
    bucket_id = 'watch-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "watch_media_authenticated_delete_own" on storage.objects;
create policy "watch_media_authenticated_delete_own" on storage.objects
  for delete using (
    bucket_id = 'watch-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 6. Realtime Publication for Messages, Playlists & Live Classrooms
do $$
begin
  alter publication supabase_realtime add table public.live_session_messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.live_session_participants;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.live_sessions;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
