-- ============================================================================
-- TechTotsGen — Phase 2 Initial Supabase PostgreSQL Schema & RLS Policies
-- Target: Supabase (PostgreSQL 15+ with auth.users)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. IDENTITY, PREFERENCES, INTERESTS & SAFETY
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique check (username ~ '^[a-zA-Z0-9_]{3,20}$'),
  first_name text not null default '',
  last_name text not null default '',
  display_name text not null default '',
  bio text not null default '',
  avatar_url text,
  date_of_birth date,
  is_minor boolean not null default true,
  primary_role text not null default 'learner' check (primary_role in ('learner', 'creator', 'mentor')),
  platform_role text not null default 'user' check (platform_role in ('user', 'moderator', 'admin')),
  onboarding_completed boolean not null default false,
  status text not null default 'active' check (status in ('active', 'suspended', 'deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  reader_font_size text not null default 'md' check (reader_font_size in ('sm', 'md', 'lg')),
  reduced_motion boolean not null default false,
  dm_permission text not null default 'followers' check (dm_permission in ('everyone', 'followers', 'none')),
  discoverable_profile boolean not null default true,
  notification_settings jsonb not null default '{"replies": true, "mentions": true, "events": true, "live": true}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.interests (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  label text not null,
  category text not null check (category in ('topic', 'learning_style'))
);

create table if not exists public.user_interests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  interest_id uuid not null references public.interests(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, interest_id)
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Enforce youth safeguard & prevent client-side privilege escalation
create or replace function public.enforce_profile_guards()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Compute is_minor from date_of_birth if provided
  if new.date_of_birth is not null then
    new.is_minor := (date_part('year', age(current_date, new.date_of_birth)) < 18);
  end if;

  -- Prevent regular authenticated clients from changing platform_role or status
  if current_setting('request.jwt.claim.role', true) = 'authenticated' then
    if tg_op = 'INSERT' then
      new.platform_role := 'user';
      new.status := 'active';
    elsif tg_op = 'UPDATE' then
      new.platform_role := old.platform_role;
      new.status := old.status;
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_enforce_profile_guards on public.profiles;
create trigger trg_enforce_profile_guards
before insert or update on public.profiles
for each row execute function public.enforce_profile_guards();

-- ----------------------------------------------------------------------------
-- 2. COMMUNITIES, SOCIAL FEED, COMMENTS, REACTIONS & SAVES
-- ----------------------------------------------------------------------------

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  category text not null default 'general',
  cover_url text,
  is_private boolean not null default false,
  youth_safe_only boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.community_memberships (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator', 'owner')),
  status text not null default 'active' check (status in ('active', 'pending', 'banned')),
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  community_id uuid references public.communities(id) on delete cascade,
  title text,
  body text not null,
  media_urls jsonb not null default '[]'::jsonb,
  topic_tags text[] not null default '{}',
  is_announcement boolean not null default false,
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'community')),
  moderation_status text not null default 'approved' check (moderation_status in ('approved', 'pending', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_posts_created_at on public.posts (created_at desc);
create index if not exists idx_posts_community on public.posts (community_id, created_at desc);

create table if not exists public.community_discussions (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  is_pinned boolean not null default false,
  is_locked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'video', 'discussion', 'project')),
  target_id uuid not null,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null,
  moderation_status text not null default 'approved' check (moderation_status in ('approved', 'removed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_comments_target on public.comments (target_type, target_id, created_at asc);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'video')),
  target_id uuid not null,
  reaction_type text not null default 'like' check (reaction_type in ('like', 'celebrate', 'insightful')),
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);

create table if not exists public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null check (item_type in ('post', 'video', 'resource')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);

-- ----------------------------------------------------------------------------
-- 3. MESSAGING & NOTIFICATIONS
-- ----------------------------------------------------------------------------

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('dm', 'group')),
  title text,
  avatar_url text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin')),
  request_status text not null default 'accepted' check (request_status in ('accepted', 'pending', 'declined')),
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade,
  community_id uuid references public.communities(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  attachment_url text,
  created_at timestamptz not null default now(),
  check ((conversation_id is not null and community_id is null) or (conversation_id is null and community_id is not null))
);

create index if not exists idx_messages_conversation on public.messages (conversation_id, created_at desc);
create index if not exists idx_messages_community on public.messages (community_id, created_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  title text not null,
  reference_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications (user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. WATCH, LIVE SESSIONS & EVENTS
-- ----------------------------------------------------------------------------

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'stem',
  video_url text not null,
  thumbnail_url text,
  duration_seconds integer not null default 0,
  views_count integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.playlist_items (
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  position integer not null default 0,
  primary key (playlist_id, video_id)
);

create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  topic text not null default '',
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended')),
  is_mentor_moderated boolean not null default true,
  recording_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.live_session_participants (
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'participant' check (role in ('host', 'moderator', 'participant')),
  reminder_set boolean not null default false,
  hand_raised boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location_label text not null default 'Virtual Summit',
  capacity integer not null default 200,
  banner_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.event_registrations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  track_interest text not null default 'General Audience',
  status text not null default 'confirmed' check (status in ('confirmed', 'waitlist', 'cancelled')),
  registered_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 5. ARCADE, PROJECTS, BIBLE & LEARNING RESOURCES
-- ----------------------------------------------------------------------------

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null default '',
  max_players integer not null default 1
);

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0,
  xp_earned integer not null default 0,
  duration_ms integer,
  created_at timestamptz not null default now()
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null,
  xp_reward integer not null default 50
);

create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.arcade_lobbies (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  host_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished')),
  created_at timestamptz not null default now()
);

create table if not exists public.arcade_lobby_players (
  lobby_id uuid not null references public.arcade_lobbies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (lobby_id, user_id)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  summary text not null default '',
  category text not null default 'robotics',
  visibility text not null default 'public' check (visibility in ('public', 'team')),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.project_memberships (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'contributor' check (role in ('lead', 'contributor', 'mentor')),
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  due_date date,
  is_completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.project_submissions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  submitted_by uuid not null references public.profiles(id) on delete cascade,
  artifact_url text not null,
  notes text not null default '',
  status text not null default 'submitted' check (status in ('submitted', 'reviewed', 'approved')),
  created_at timestamptz not null default now()
);

create table if not exists public.bible_reading_plans (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null default '',
  total_days integer not null default 30
);

create table if not exists public.user_reading_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.bible_reading_plans(id) on delete cascade,
  current_day integer not null default 1,
  completed_days integer[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, plan_id)
);

create table if not exists public.bible_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_name text not null,
  chapter integer not null,
  verse integer,
  translation text not null default 'WEB',
  created_at timestamptz not null default now()
);

create table if not exists public.bible_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_name text not null,
  chapter integer not null,
  verse integer,
  note_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bible_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_name text not null,
  chapter integer not null,
  read_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete set null,
  title text not null,
  summary text not null default '',
  category text not null default 'stem',
  format text not null default 'guide' check (format in ('pdf', 'guide', 'kit', 'deck')),
  file_url text,
  age_group text not null default 'all',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. SAFETY REPORTS & MODERATION ACTIONS
-- ----------------------------------------------------------------------------

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'video', 'user', 'community', 'message')),
  target_id uuid not null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null references public.profiles(id) on delete restrict,
  report_id uuid references public.reports(id) on delete set null,
  target_type text not null,
  target_id uuid not null,
  action text not null check (action in ('approve', 'remove', 'warn', 'ban')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) BASELINE POLICIES
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_interests enable row level security;
alter table public.follows enable row level security;
alter table public.user_blocks enable row level security;
alter table public.communities enable row level security;
alter table public.community_memberships enable row level security;
alter table public.posts enable row level security;
alter table public.community_discussions enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.saved_items enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.videos enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_items enable row level security;
alter table public.live_sessions enable row level security;
alter table public.live_session_participants enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;
alter table public.game_scores enable row level security;
alter table public.user_achievements enable row level security;
alter table public.arcade_lobbies enable row level security;
alter table public.arcade_lobby_players enable row level security;
alter table public.projects enable row level security;
alter table public.project_memberships enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_submissions enable row level security;
alter table public.user_reading_progress enable row level security;
alter table public.bible_bookmarks enable row level security;
alter table public.bible_notes enable row level security;
alter table public.bible_history enable row level security;
alter table public.resources enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_actions enable row level security;

-- Profiles: users read public active profiles (not blocked), manage own profile
create policy "profiles_select_active" on public.profiles
  for select using (
    status = 'active'
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = profiles.id)
         or (b.blocker_id = profiles.id and b.blocked_id = auth.uid())
    )
  );

create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- User Preferences, Saved Items, Notifications, Bible Notes/Bookmarks/History: strictly owner-only
create policy "prefs_own" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "saved_own" on public.saved_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notifications_own" on public.notifications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "bible_progress_own" on public.user_reading_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "bible_bookmarks_own" on public.bible_bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "bible_notes_own" on public.bible_notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "bible_history_own" on public.bible_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Posts: approved public posts readable; authors manage own posts
create policy "posts_select_visible" on public.posts
  for select using (
    moderation_status = 'approved'
    and (visibility = 'public' or author_id = auth.uid())
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = posts.author_id)
         or (b.blocker_id = posts.author_id and b.blocked_id = auth.uid())
    )
  );

create policy "posts_insert_own" on public.posts
  for insert with check (auth.uid() = author_id);

create policy "posts_update_own" on public.posts
  for update using (auth.uid() = author_id) with check (auth.uid() = author_id);

create policy "posts_delete_own" on public.posts
  for delete using (auth.uid() = author_id);

-- Messages: only participants in accepted/pending conversations or community members
create policy "messages_select_participant" on public.messages
  for select using (
    (conversation_id is not null and exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = messages.conversation_id and cp.user_id = auth.uid()
    ))
    or
    (community_id is not null and exists (
      select 1 from public.community_memberships cm
      where cm.community_id = messages.community_id and cm.user_id = auth.uid() and cm.status = 'active'
    ))
  );

-- Youth Safeguard DM protection: prevent non-mutual strangers from initiating DM with minors
create policy "cp_insert_safeguard" on public.conversation_participants
  for insert with check (
    auth.uid() = user_id
    or (
      not exists (
        select 1 from public.profiles target
        where target.id = conversation_participants.user_id
          and target.is_minor = true
      )
      or exists (
        select 1 from public.follows f1
        join public.follows f2 on f1.follower_id = f2.following_id and f1.following_id = f2.follower_id
        where f1.follower_id = auth.uid() and f1.following_id = conversation_participants.user_id
      )
    )
  );

-- Reports: reporters can insert & view their own reports; moderators/admins view all
create policy "reports_insert_own" on public.reports
  for insert with check (auth.uid() = reporter_id);

create policy "reports_select_own_or_mod" on public.reports
  for select using (
    auth.uid() = reporter_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.platform_role in ('moderator', 'admin')
    )
  );

-- Public read catalogs (Events, Games, Resources, Videos)
create policy "videos_public_read" on public.videos for select using (is_published = true);
create policy "events_public_read" on public.events for select using (true);
create policy "resources_public_read" on public.resources for select using (true);
