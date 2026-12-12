-- ============================================================================
-- TechTotsGen — Phase 4 Authentication, Onboarding, Storage & Profile Triggers
-- ============================================================================

-- 1. Automatically provision profile & user_preferences when auth.users is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_first text;
  v_last text;
begin
  v_full_name := coalesce(trim(new.raw_user_meta_data ->> 'full_name'), '');
  v_first := split_part(v_full_name, ' ', 1);
  if position(' ' in v_full_name) > 0 then
    v_last := trim(substring(v_full_name from position(' ' in v_full_name) + 1));
  else
    v_last := '';
  end if;

  insert into public.profiles (
    id,
    first_name,
    last_name,
    display_name,
    onboarding_completed
  )
  values (
    new.id,
    v_first,
    v_last,
    v_full_name,
    false
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 2. Seed interests & learning styles referenced during Onboarding Step 3
insert into public.interests (slug, label, category) values
  ('software-coding', 'Software & Coding', 'topic'),
  ('robotics-hardware', 'Robotics & Hardware', 'topic'),
  ('ui-ux-design', 'UI/UX Design', 'topic'),
  ('science-space', 'Science & Space', 'topic'),
  ('logic-games-arcade', 'Logic Games & Arcade', 'topic'),
  ('faith-bible-study', 'Faith & Bible Study', 'topic'),
  ('digital-music', 'Digital Music', 'topic'),
  ('creative-writing', 'Creative Writing', 'topic'),
  ('hands-on-team-projects', 'Hands-on team projects', 'learning_style'),
  ('short-video-lessons', 'Short video lessons', 'learning_style'),
  ('live-classrooms', 'Live classrooms', 'learning_style'),
  ('daily-reading-challenges', 'Daily reading & challenges', 'learning_style')
on conflict (slug) do update set
  label = excluded.label,
  category = excluded.category;

-- 3. Additional RLS Policies for Onboarding & Social Graph Tables
alter table public.interests enable row level security;

drop policy if exists "interests_public_read" on public.interests;
create policy "interests_public_read" on public.interests
  for select using (true);

drop policy if exists "user_interests_select_own" on public.user_interests;
create policy "user_interests_select_own" on public.user_interests
  for select using (auth.uid() = user_id);

drop policy if exists "user_interests_insert_own" on public.user_interests;
create policy "user_interests_insert_own" on public.user_interests
  for insert with check (auth.uid() = user_id);

drop policy if exists "user_interests_delete_own" on public.user_interests;
create policy "user_interests_delete_own" on public.user_interests
  for delete using (auth.uid() = user_id);

drop policy if exists "follows_public_read" on public.follows;
create policy "follows_public_read" on public.follows
  for select using (true);

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own" on public.follows
  for insert with check (auth.uid() = follower_id);

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own" on public.follows
  for delete using (auth.uid() = follower_id);

drop policy if exists "communities_select_visible" on public.communities;
create policy "communities_select_visible" on public.communities
  for select using (
    is_private = false
    or created_by = auth.uid()
    or exists (
      select 1 from public.community_memberships cm
      where cm.community_id = communities.id
        and cm.user_id = auth.uid()
        and cm.status = 'active'
    )
  );

drop policy if exists "communities_insert_authenticated" on public.communities;
create policy "communities_insert_authenticated" on public.communities
  for insert with check (auth.uid() = created_by);

drop policy if exists "community_memberships_select" on public.community_memberships;
create policy "community_memberships_select" on public.community_memberships
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.communities c
      where c.id = community_memberships.community_id and c.is_private = false
    )
  );

drop policy if exists "community_memberships_insert_own" on public.community_memberships;
create policy "community_memberships_insert_own" on public.community_memberships
  for insert with check (auth.uid() = user_id and role = 'member');

drop policy if exists "community_memberships_delete_own" on public.community_memberships;
create policy "community_memberships_delete_own" on public.community_memberships
  for delete using (auth.uid() = user_id);

-- 4. Storage Bucket & Policies for User Avatars
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_authenticated_upload_own" on storage.objects;
create policy "avatars_authenticated_upload_own" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_authenticated_update_own" on storage.objects;
create policy "avatars_authenticated_update_own" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_authenticated_delete_own" on storage.objects;
create policy "avatars_authenticated_delete_own" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
