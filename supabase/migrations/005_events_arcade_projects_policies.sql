-- ============================================================================
-- TechTotsGen — Phase 7 Events, Arcade & Projects Policies, Triggers & Storage
-- ============================================================================

-- 1. Events & Registrations Enhancements
alter table public.events
  add column if not exists category text not null default 'showcase',
  add column if not exists schedule_json jsonb not null default '[]'::jsonb;

alter table public.event_registrations
  add column if not exists ticket_code text,
  add column if not exists attendee_name text;

drop policy if exists "events_public_read" on public.events;
create policy "events_public_read" on public.events
  for select using (true);

drop policy if exists "events_insert_own" on public.events;
create policy "events_insert_own" on public.events
  for insert with check (auth.uid() = organizer_id);

drop policy if exists "events_update_own" on public.events;
create policy "events_update_own" on public.events
  for update using (auth.uid() = organizer_id) with check (auth.uid() = organizer_id);

drop policy if exists "events_delete_own" on public.events;
create policy "events_delete_own" on public.events
  for delete using (auth.uid() = organizer_id);

drop policy if exists "event_reg_select_own_or_organizer" on public.event_registrations;
create policy "event_reg_select_own_or_organizer" on public.event_registrations
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.events e
      where e.id = event_registrations.event_id and e.organizer_id = auth.uid()
    )
  );

drop policy if exists "event_reg_insert_own" on public.event_registrations;
create policy "event_reg_insert_own" on public.event_registrations
  for insert with check (auth.uid() = user_id);

drop policy if exists "event_reg_update_own" on public.event_registrations;
create policy "event_reg_update_own" on public.event_registrations
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "event_reg_delete_own" on public.event_registrations;
create policy "event_reg_delete_own" on public.event_registrations
  for delete using (auth.uid() = user_id);

create or replace function public.get_event_confirmed_counts()
returns table (event_id uuid, confirmed_count bigint)
language sql
security definer
stable
set search_path = public
as $$
  select er.event_id, count(*)::bigint as confirmed_count
  from public.event_registrations er
  where er.status = 'confirmed'
  group by er.event_id;
$$;

-- 2. Arcade: Games, Scores, Achievements & Multiplayer Lobbies
alter table public.games
  add column if not exists category text not null default 'logic',
  add column if not exists cover_url text,
  add column if not exists difficulty text not null default 'Standard';

alter table public.achievements
  add column if not exists icon text not null default 'emoji_events';

alter table public.arcade_lobbies
  add column if not exists room_code text,
  add column if not exists title text;

drop policy if exists "games_public_read" on public.games;
create policy "games_public_read" on public.games
  for select using (true);

drop policy if exists "game_scores_public_read" on public.game_scores;
create policy "game_scores_public_read" on public.game_scores
  for select using (true);

drop policy if exists "game_scores_insert_own" on public.game_scores;
create policy "game_scores_insert_own" on public.game_scores
  for insert with check (auth.uid() = user_id);

drop policy if exists "achievements_public_read" on public.achievements;
create policy "achievements_public_read" on public.achievements
  for select using (true);

drop policy if exists "user_achievements_public_read" on public.user_achievements;
create policy "user_achievements_public_read" on public.user_achievements
  for select using (true);

drop policy if exists "user_achievements_insert_own" on public.user_achievements;
create policy "user_achievements_insert_own" on public.user_achievements
  for insert with check (auth.uid() = user_id);

drop policy if exists "arcade_lobbies_public_read" on public.arcade_lobbies;
create policy "arcade_lobbies_public_read" on public.arcade_lobbies
  for select using (true);

drop policy if exists "arcade_lobbies_insert_own" on public.arcade_lobbies;
create policy "arcade_lobbies_insert_own" on public.arcade_lobbies
  for insert with check (auth.uid() = host_id);

drop policy if exists "arcade_lobbies_update_own" on public.arcade_lobbies;
create policy "arcade_lobbies_update_own" on public.arcade_lobbies
  for update using (auth.uid() = host_id) with check (auth.uid() = host_id);

drop policy if exists "arcade_lobbies_delete_own" on public.arcade_lobbies;
create policy "arcade_lobbies_delete_own" on public.arcade_lobbies
  for delete using (auth.uid() = host_id);

drop policy if exists "arcade_lobby_players_public_read" on public.arcade_lobby_players;
create policy "arcade_lobby_players_public_read" on public.arcade_lobby_players
  for select using (true);

drop policy if exists "arcade_lobby_players_insert_own" on public.arcade_lobby_players;
create policy "arcade_lobby_players_insert_own" on public.arcade_lobby_players
  for insert with check (auth.uid() = user_id);

drop policy if exists "arcade_lobby_players_update_own" on public.arcade_lobby_players;
create policy "arcade_lobby_players_update_own" on public.arcade_lobby_players
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "arcade_lobby_players_delete_own" on public.arcade_lobby_players;
create policy "arcade_lobby_players_delete_own" on public.arcade_lobby_players
  for delete using (auth.uid() = user_id);

-- Idempotent core Arcade catalog seeds
insert into public.games (slug, title, description, max_players, category, difficulty)
values
  (
    'circuit-path',
    'Circuit Path: Binary Grid',
    'Toggle interconnected binary nodes so the full logic board lights up in the fewest moves.',
    4,
    'logic',
    'Level 1-5'
  ),
  (
    'orbital-mechanics-quest',
    'Orbital Mechanics Quest',
    'Calibrate launch angle and delta-v thrust to guide your telemetry probe around gravitational wells.',
    2,
    'stem',
    'Physics Lab'
  )
on conflict (slug) do nothing;

insert into public.achievements (slug, title, description, xp_reward, icon)
values
  (
    '7-day-logic-streak',
    '7-Day Logic Streak',
    'Complete a logic circuit challenge and verify your score on the leaderboard.',
    150,
    'local_fire_department'
  ),
  (
    'zero-waste-circuit',
    'Zero-Waste Circuit',
    'Solve any Circuit Path board at or below the target move par.',
    200,
    'memory'
  ),
  (
    'stem-pioneer',
    'STEM Pioneer',
    'Complete an Orbital Mechanics Quest telemetry capture.',
    180,
    'rocket_launch'
  )
on conflict (slug) do nothing;

-- 3. Projects, Memberships, Milestones & Submissions
alter table public.projects
  add column if not exists repository_label text not null default '',
  add column if not exists cover_url text;

create or replace function public.is_project_member(proj_id uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = proj_id and p.owner_id = uid
  )
  or exists (
    select 1 from public.project_memberships pm
    where pm.project_id = proj_id and pm.user_id = uid
  );
$$;

create or replace function public.is_project_lead(proj_id uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = proj_id and p.owner_id = uid
  )
  or exists (
    select 1 from public.project_memberships pm
    where pm.project_id = proj_id and pm.user_id = uid and pm.role = 'lead'
  );
$$;

create or replace function public.add_project_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_memberships (project_id, user_id, role)
  values (new.id, new.owner_id, 'lead')
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_projects_owner_membership on public.projects;
create trigger trg_projects_owner_membership
  after insert on public.projects
  for each row execute function public.add_project_owner_membership();

drop policy if exists "projects_select_visible" on public.projects;
create policy "projects_select_visible" on public.projects
  for select using (
    visibility = 'public'
    or public.is_project_member(id, auth.uid())
  );

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own" on public.projects
  for insert with check (auth.uid() = owner_id);

drop policy if exists "projects_update_lead" on public.projects;
create policy "projects_update_lead" on public.projects
  for update using (public.is_project_lead(id, auth.uid()))
  with check (public.is_project_lead(id, auth.uid()));

drop policy if exists "projects_delete_owner" on public.projects;
create policy "projects_delete_owner" on public.projects
  for delete using (auth.uid() = owner_id);

drop policy if exists "project_memberships_select_visible" on public.project_memberships;
create policy "project_memberships_select_visible" on public.project_memberships
  for select using (
    exists (
      select 1 from public.projects p
      where p.id = project_memberships.project_id
        and (p.visibility = 'public' or public.is_project_member(p.id, auth.uid()))
    )
  );

drop policy if exists "project_memberships_insert_own_or_lead" on public.project_memberships;
create policy "project_memberships_insert_own_or_lead" on public.project_memberships
  for insert with check (
    public.is_project_lead(project_id, auth.uid())
    or (
      auth.uid() = user_id
      and role = 'contributor'
      and exists (
        select 1 from public.projects p
        where p.id = project_id and p.visibility = 'public'
      )
    )
  );

drop policy if exists "project_memberships_delete_own_or_lead" on public.project_memberships;
create policy "project_memberships_delete_own_or_lead" on public.project_memberships
  for delete using (
    auth.uid() = user_id or public.is_project_lead(project_id, auth.uid())
  );

drop policy if exists "project_milestones_select_visible" on public.project_milestones;
create policy "project_milestones_select_visible" on public.project_milestones
  for select using (
    exists (
      select 1 from public.projects p
      where p.id = project_milestones.project_id
        and (p.visibility = 'public' or public.is_project_member(p.id, auth.uid()))
    )
  );

drop policy if exists "project_milestones_manage_member" on public.project_milestones;
create policy "project_milestones_manage_member" on public.project_milestones
  for all using (public.is_project_member(project_id, auth.uid()))
  with check (public.is_project_member(project_id, auth.uid()));

drop policy if exists "project_submissions_select_visible" on public.project_submissions;
create policy "project_submissions_select_visible" on public.project_submissions
  for select using (
    exists (
      select 1 from public.projects p
      where p.id = project_submissions.project_id
        and (p.visibility = 'public' or public.is_project_member(p.id, auth.uid()))
    )
  );

drop policy if exists "project_submissions_insert_member" on public.project_submissions;
create policy "project_submissions_insert_member" on public.project_submissions
  for insert with check (
    auth.uid() = submitted_by
    and public.is_project_member(project_id, auth.uid())
  );

drop policy if exists "project_submissions_update_lead" on public.project_submissions;
create policy "project_submissions_update_lead" on public.project_submissions
  for update using (
    auth.uid() = submitted_by or public.is_project_lead(project_id, auth.uid())
  );

-- 4. Storage Bucket & Policies for Project Build Artifacts
insert into storage.buckets (id, name, public)
values ('project-artifacts', 'project-artifacts', true)
on conflict (id) do update set public = true;

drop policy if exists "project_artifacts_public_read" on storage.objects;
create policy "project_artifacts_public_read" on storage.objects
  for select using (bucket_id = 'project-artifacts');

drop policy if exists "project_artifacts_auth_upload_own" on storage.objects;
create policy "project_artifacts_auth_upload_own" on storage.objects
  for insert with check (
    bucket_id = 'project-artifacts'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "project_artifacts_auth_delete_own" on storage.objects;
create policy "project_artifacts_auth_delete_own" on storage.objects
  for delete using (
    bucket_id = 'project-artifacts'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 5. Realtime Publication for Multiplayer Lobbies & Project Workspaces
do $$
begin
  alter publication supabase_realtime add table public.arcade_lobbies;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.arcade_lobby_players;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.project_milestones;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.project_submissions;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.event_registrations;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
