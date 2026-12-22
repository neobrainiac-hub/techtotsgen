-- ============================================================================
-- TechTotsGen — Migration 017: 24-Hour Photo & Video Stories
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 016 without modifying history.
--   * A story is photo/video only: media_type is constrained to image|video.
--   * Every story expires exactly 24 hours after it is created. Expiry is
--     enforced by the table itself (default + check constraint), never by the
--     client, and RLS hides expired rows from every reader.
--   * The story-media bucket mirrors post-media: public read, authenticated
--     upload into the member's own folder, delete only inside that folder.
--   * Expired rows stay in the table until purged; they are never readable
--     once expires_at passes, so a periodic purge is housekeeping only.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Stories table with a hard 24-hour lifetime
-- ----------------------------------------------------------------------------
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null check (length(pg_catalog.btrim(media_url)) > 0),
  media_type text not null check (media_type in ('image', 'video')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint stories_expire_within_24_hours check (
    expires_at > created_at
    and expires_at <= created_at + interval '24 hours'
  )
);

create index if not exists stories_expiry_idx
  on public.stories (expires_at desc);

create index if not exists stories_author_expiry_idx
  on public.stories (author_id, expires_at desc);

-- ----------------------------------------------------------------------------
-- 2. Row level security: active stories for signed-in members, own writes only
-- ----------------------------------------------------------------------------
alter table public.stories enable row level security;

drop policy if exists "stories_active_read" on public.stories;
create policy "stories_active_read" on public.stories
  for select using (
    auth.uid() is not null
    and expires_at > now()
  );

drop policy if exists "stories_author_insert" on public.stories;
create policy "stories_author_insert" on public.stories
  for insert with check (author_id = auth.uid());

drop policy if exists "stories_author_delete" on public.stories;
create policy "stories_author_delete" on public.stories
  for delete using (author_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 3. Table privileges (RLS above still decides which rows each member sees)
-- ----------------------------------------------------------------------------
grant select, insert, delete on public.stories to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Story media storage bucket
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('story-media', 'story-media', true)
on conflict (id) do update set public = true;

drop policy if exists "story_media_public_read" on storage.objects;
create policy "story_media_public_read" on storage.objects
  for select using (bucket_id = 'story-media');

drop policy if exists "story_media_authenticated_upload_own" on storage.objects;
create policy "story_media_authenticated_upload_own" on storage.objects
  for insert with check (
    bucket_id = 'story-media'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "story_media_authenticated_delete_own" on storage.objects;
create policy "story_media_authenticated_delete_own" on storage.objects
  for delete using (
    bucket_id = 'story-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
