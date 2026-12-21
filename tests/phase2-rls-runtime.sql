-- ============================================================================
-- TechTotsGen — Phase 2 (Migration 009) PostgreSQL RLS & Trigger Runtime Suite
-- ============================================================================
-- Covers V-12 through V-16, V-21, and V-22:
--   * V-12: Posts membership, private communities, require_post_approval,
--           immutable/self-approval/announcement/mod-field guards
--   * V-13: Messaging pending-DM restriction, declined-DM lock, user_blocks
--   * V-14: Profiles DOB immutability, server is_minor, Youth Safeguards,
--           discoverable_profile, column-level revokes, get_own_profile,
--           get_discoverable_profiles, is_username_available, delete_own_account
--   * V-15: Comments target visibility, discussion lock, blocks, mod isolation
--   * V-16: Community memberships anon/banned privacy & safe member counts
--   * V-21: Community discussions pin/lock/edit guards & follows block cleanup
--   * V-22: Moderation actions authorization & community post audit logs
--
-- Safety Guarantees:
--   * Executes exclusively inside BEGIN ... ROLLBACK (never commits changes).
--   * Refuses to run if synthetic test UUIDs collide with existing auth.users.
--   * Must ONLY be run against an isolated local Postgres or staging database
--     with migrations 001..009 applied. NEVER run against production.
--
-- Usage:
--   psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f tests/phase2-rls-runtime.sql
-- ============================================================================

begin;

do $$
declare
  v_adult_a  uuid := '61111111-1111-4111-8111-111111111111'; -- Adult community owner
  v_adult_b  uuid := '62222222-2222-4222-8222-222222222222'; -- Adult community moderator
  v_learner  uuid := '63333333-3333-4333-8333-633333333333'; -- Adult learner member
  v_minor    uuid := '64444444-4444-4444-8444-644444444444'; -- Minor learner (< 18)
  v_outsider uuid := '65555555-5555-4555-8555-655555555555'; -- Non-member / blocked peer
  v_plat_mod uuid := '66666666-6666-4666-8666-666666666666'; -- Platform moderator
  v_mentor   uuid := '67777777-7777-4777-8777-677777777777'; -- Adult mentor

  v_pub_comm_id   uuid;
  v_priv_comm_id  uuid;
  v_post_appr_id  uuid;
  v_post_pend_id  uuid;
  v_post_priv_id  uuid;
  v_post_rem_id   uuid;
  v_disc_id       uuid;
  v_comment_id    uuid;
  v_dm_pend_id    uuid;
  v_dm_decl_id    uuid;
  v_dm_acc_id     uuid;
  v_group_id      uuid;
  v_report_id     uuid;

  v_count   integer;
  v_bool    boolean;
  v_text    text;
  v_raised  boolean;
begin
  -- --------------------------------------------------------------------------
  -- 0. Safety check & Migration 009 prerequisites
  -- --------------------------------------------------------------------------
  if exists (
    select 1 from auth.users
    where id in (v_adult_a, v_adult_b, v_learner, v_minor, v_outsider, v_plat_mod, v_mentor)
  ) then
    raise exception 'ABORT: Phase 2 synthetic test UUIDs already exist in auth.users. Run only in an isolated DB.';
  end if;

  if not exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'get_own_profile'
  ) then
    raise exception 'FAIL: Migration 009 not applied (public.get_own_profile missing).';
  end if;

  insert into auth.users (id, email)
  values
    (v_adult_a,  'p2.adult_a@techtotsgen.invalid'),
    (v_adult_b,  'p2.adult_b@techtotsgen.invalid'),
    (v_learner,  'p2.learner@techtotsgen.invalid'),
    (v_minor,    'p2.minor@techtotsgen.invalid'),
    (v_outsider, 'p2.outsider@techtotsgen.invalid'),
    (v_plat_mod, 'p2.platmod@techtotsgen.invalid'),
    (v_mentor,   'p2.mentor@techtotsgen.invalid');

  insert into public.profiles (
    id, username, first_name, last_name, display_name, date_of_birth,
    primary_role, platform_role, onboarding_completed, status
  )
  values
    (v_adult_a,  'p2_adult_a',  'Alice', 'Owner',    'Alice Owner',    date '1994-03-15', 'creator', 'user',      true, 'active'),
    (v_adult_b,  'p2_adult_b',  'Bob',   'Mod',      'Bob Mod',      date '1992-07-20', 'creator', 'user',      true, 'active'),
    (v_learner,  'p2_learner',  'Leo',   'Learner',  'Leo Learner',  date '1999-11-02', 'learner', 'user',      true, 'active'),
    (v_minor,    'p2_minor',    'Mia',   'Youth',    'Mia Youth',    current_date - interval '14 years', 'learner', 'user', true, 'active'),
    (v_outsider, 'p2_outsider', 'Owen',  'Outsider', 'Owen Outsider',date '1996-01-08', 'learner', 'user',      true, 'active'),
    (v_plat_mod, 'p2_platmod',  'Pat',   'Safety',   'Pat Safety',   date '1990-04-12', 'mentor',  'moderator', true, 'active'),
    (v_mentor,   'p2_mentor',   'Maya',  'Mentor',   'Maya Mentor',  date '1991-09-25', 'mentor',  'user',      true, 'active')
  on conflict (id) do update set
    username = excluded.username,
    date_of_birth = excluded.date_of_birth,
    primary_role = excluded.primary_role,
    platform_role = excluded.platform_role,
    onboarding_completed = true,
    status = 'active';

  -- Verify V-14 server-computed is_minor + minor preference sync
  select is_minor into v_bool from public.profiles where id = v_minor;
  if v_bool is distinct from true then
    raise exception 'FAIL V-14: minor DOB did not compute is_minor = true';
  end if;

  select is_minor into v_bool from public.profiles where id = v_adult_a;
  if v_bool is distinct from false then
    raise exception 'FAIL V-14: adult DOB did not compute is_minor = false';
  end if;

  insert into public.user_preferences (user_id, dm_permission, discoverable_profile)
  values
    (v_adult_a,  'everyone',  true),
    (v_adult_b,  'everyone',  true),
    (v_learner,  'everyone',  false), -- Non-discoverable adult
    (v_outsider, 'everyone',  true),
    (v_plat_mod, 'followers', false),
    (v_mentor,   'everyone',  true)
  on conflict (user_id) do update set
    dm_permission = excluded.dm_permission,
    discoverable_profile = excluded.discoverable_profile;

  -- Create public approval-required community & private community (owner = adult_a)
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  insert into public.communities (
    slug, name, description, category, is_private, youth_safe_only, require_post_approval, created_by
  )
  values (
    'p2-public-lab', 'Phase 2 Public Lab', 'Approval moderated STEM lab', 'stem', false, true, true, v_adult_a
  )
  returning id into v_pub_comm_id;

  insert into public.communities (
    slug, name, description, category, is_private, youth_safe_only, require_post_approval, created_by
  )
  values (
    'p2-private-club', 'Phase 2 Private Club', 'Invite-only robotics team', 'stem', true, true, false, v_adult_a
  )
  returning id into v_priv_comm_id;

  -- Add moderator adult_b & members via admin context for deterministic fixture state
  execute 'reset role';
  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  insert into public.community_memberships (community_id, user_id, role, status)
  values
    (v_pub_comm_id,  v_adult_b,  'moderator', 'active'),
    (v_pub_comm_id,  v_learner,  'member',    'active'),
    (v_pub_comm_id,  v_outsider, 'member',    'banned'),
    (v_priv_comm_id, v_adult_b,  'moderator', 'active')
  on conflict (community_id, user_id) do update set role = excluded.role, status = excluded.status;

  -- Seed a safety report for V-22 platform moderator check
  insert into public.reports (reporter_id, target_type, target_id, reason, details, status)
  values (v_learner, 'user', v_outsider, 'Harassment', 'Test report', 'open')
  returning id into v_report_id;

  -- ==========================================================================
  -- V-14 TESTS: Column Revokes, Self-Profile RPC, Discoverable Profile, DOB & Youth Safeguards
  -- ==========================================================================
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';

  -- Anon cannot SELECT sensitive profiles columns directly
  v_raised := false;
  begin
    execute 'select date_of_birth from public.profiles limit 1';
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-14: anon could SELECT profiles.date_of_birth';
  end if;

  v_raised := false;
  begin
    execute 'select is_minor, status, first_name, last_name from public.profiles limit 1';
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-14: anon could SELECT sensitive profiles columns';
  end if;

  -- Anon cannot see non-discoverable adult (v_learner) or minor (v_minor)
  select count(*) into v_count
  from public.profiles
  where id in (v_learner, v_minor);
  if v_count <> 0 then
    raise exception 'FAIL V-14: anon saw non-discoverable or minor profile';
  end if;

  -- Anon cannot call get_own_profile()
  v_raised := false;
  begin
    perform * from public.get_own_profile();
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-14: anon was permitted to execute get_own_profile()';
  end if;

  -- Switch to minor user
  execute 'reset role';
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_minor::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_minor::text)::text, true);
  execute 'set local role authenticated';

  -- Authenticated cannot SELECT sensitive columns from public.profiles
  v_raised := false;
  begin
    execute 'select date_of_birth from public.profiles where id = $1' using v_adult_a;
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-14: authenticated role could SELECT profiles.date_of_birth';
  end if;

  -- Minor can fetch full own profile via get_own_profile()
  select count(*) into v_count from public.get_own_profile() where id = v_minor and is_minor = true;
  if v_count <> 1 then
    raise exception 'FAIL V-14: get_own_profile() failed to return own profile';
  end if;

  -- Minor cannot change recorded date_of_birth to become adult
  v_raised := false;
  begin
    update public.profiles set date_of_birth = date '1990-01-01' where id = v_minor;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-14: minor bypassed date_of_birth immutability';
  end if;

  -- Minor cannot escalate platform_role or status
  v_raised := false;
  begin
    update public.profiles set platform_role = 'admin' where id = v_minor;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-14: minor escalated platform_role';
  end if;

  -- Minor CAN choose direct messages from everyone (restriction removed in Migration 013)
  v_raised := false;
  begin
    update public.user_preferences set dm_permission = 'everyone' where user_id = v_minor;
  exception when others then
    v_raised := true;
  end;
  if v_raised then
    raise exception 'FAIL V-14: minor dm_permission = everyone was blocked';
  end if;

  select dm_permission into v_text from public.user_preferences where user_id = v_minor;
  if v_text is distinct from 'everyone' then
    raise exception 'FAIL V-14: minor dm_permission preference did not persist';
  end if;

  -- Minor CAN opt into profile discoverability (restriction removed in Migration 012)
  v_raised := false;
  begin
    update public.user_preferences set discoverable_profile = true where user_id = v_minor;
  exception when others then
    v_raised := true;
  end;
  if v_raised then
    raise exception 'FAIL V-14: minor discoverability opt-in was blocked';
  end if;

  select discoverable_profile into v_bool from public.user_preferences where user_id = v_minor;
  if v_bool is distinct from true then
    raise exception 'FAIL V-14: minor discoverable_profile preference did not persist';
  end if;

  -- get_discoverable_profiles includes the opted-in minor and v_adult_a, excludes non-discoverable v_learner
  execute 'reset role';
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';

  select count(*) into v_count
  from public.get_discoverable_profiles('p2_', null, 20) gp
  where gp.id = v_minor;
  if v_count <> 1 then
    raise exception 'FAIL V-14: get_discoverable_profiles omitted opted-in minor profile';
  end if;

  select count(*) into v_count
  from public.get_discoverable_profiles('p2_', null, 20) gp
  where gp.id = v_learner;
  if v_count <> 0 then
    raise exception 'FAIL V-14: get_discoverable_profiles exposed non-discoverable profile';
  end if;

  select count(*) into v_count
  from public.get_discoverable_profiles('p2_adult_a', null, 10) gp
  where gp.id = v_adult_a;
  if v_count <> 1 then
    raise exception 'FAIL V-14: get_discoverable_profiles omitted eligible discoverable profile';
  end if;

  -- is_username_available works without leaking private rows
  if public.is_username_available('p2_adult_a') then
    raise exception 'FAIL V-14: is_username_available returned true for taken username';
  end if;
  if not public.is_username_available('p2_fresh_name_99') then
    raise exception 'FAIL V-14: is_username_available returned false for available username';
  end if;

  -- ==========================================================================
  -- V-16 TESTS: Community Memberships Privacy & Safe Member Counts
  -- ==========================================================================
  execute 'reset role';
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';

  select count(*) into v_count
  from public.community_memberships
  where community_id in (v_pub_comm_id, v_priv_comm_id);
  if v_count <> 0 then
    raise exception 'FAIL V-16: anon enumerated community_memberships';
  end if;

  -- Anon gets active member count for public community only, not private community
  select active_count into v_count
  from public.get_community_member_counts(array[v_pub_comm_id, v_priv_comm_id])
  where community_id = v_pub_comm_id;
  if v_count <> 3 then
    raise exception 'FAIL V-16: expected 3 active members in public lab, got %', v_count;
  end if;

  select count(*) into v_count
  from public.get_community_member_counts(array[v_pub_comm_id, v_priv_comm_id])
  where community_id = v_priv_comm_id;
  if v_count <> 0 then
    raise exception 'FAIL V-16: anon received count for private community';
  end if;

  -- Ordinary member (v_learner) must NOT see banned membership row of v_outsider
  execute 'reset role';
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_learner::text)::text, true);
  execute 'set local role authenticated';

  select count(*) into v_count
  from public.community_memberships
  where community_id = v_pub_comm_id and user_id = v_outsider;
  if v_count <> 0 then
    raise exception 'FAIL V-16: ordinary member saw banned membership row';
  end if;

  -- ==========================================================================
  -- V-12 TESTS: Posts Authorization, Approval Queue & Field Protection
  -- ==========================================================================
  -- Non-member (v_minor) cannot post in public lab before joining
  execute 'reset role';
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_minor::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_minor::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    insert into public.posts (author_id, community_id, body, visibility)
    values (v_minor, v_pub_comm_id, 'Non-member post attempt', 'community');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: non-member inserted post into community';
  end if;

  -- Banned member (v_outsider) cannot post in public lab
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_outsider::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_outsider::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    insert into public.posts (author_id, community_id, body, visibility)
    values (v_outsider, v_pub_comm_id, 'Banned member post attempt', 'public');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: banned member inserted post into community';
  end if;

  -- Learner (active member) posting in approval-required community is forced to 'pending'
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_learner::text)::text, true);
  execute 'set local role authenticated';

  insert into public.posts (author_id, community_id, body, visibility, moderation_status)
  values (v_learner, v_pub_comm_id, 'Learner build update awaiting mod approval', 'public', 'approved')
  returning id into v_post_pend_id;

  select moderation_status into v_text from public.posts where id = v_post_pend_id;
  if v_text <> 'pending' then
    raise exception 'FAIL V-12: require_post_approval did not force pending status (got %)', v_text;
  end if;

  -- Learner cannot publish an announcement
  v_raised := false;
  begin
    insert into public.posts (author_id, community_id, body, visibility, is_announcement)
    values (v_learner, v_pub_comm_id, 'Fake announcement', 'community', true);
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: ordinary learner published is_announcement = true';
  end if;

  -- Learner cannot self-approve their pending post
  v_raised := false;
  begin
    update public.posts set moderation_status = 'approved' where id = v_post_pend_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: author self-approved pending post';
  end if;

  -- Learner cannot move their post to another community
  v_raised := false;
  begin
    update public.posts set community_id = null where id = v_post_pend_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: author moved post out of community';
  end if;

  -- Non-member cannot view pending post or private community posts
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_outsider::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_outsider::text)::text, true);
  execute 'set local role authenticated';

  select count(*) into v_count from public.posts where id = v_post_pend_id;
  if v_count <> 0 then
    raise exception 'FAIL V-12: outsider viewed pending post';
  end if;

  -- Private community owner posts into private club
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  insert into public.posts (author_id, community_id, body, visibility, is_announcement)
  values (v_adult_a, v_priv_comm_id, 'Private club kickoff', 'public', true)
  returning id into v_post_priv_id;

  -- Outsider must NOT see private community post even with visibility = 'public'
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_outsider::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_outsider::text)::text, true);
  execute 'set local role authenticated';

  select count(*) into v_count from public.posts where id = v_post_priv_id;
  if v_count <> 0 then
    raise exception 'FAIL V-12: non-member viewed private community post';
  end if;

  -- Community moderator (v_adult_b) CANNOT edit author's body, CAN approve post & log V-22 audit
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_b::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    update public.posts set body = 'Rewritten by moderator' where id = v_post_pend_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: community moderator modified another user''s post body';
  end if;

  update public.posts set moderation_status = 'approved' where id = v_post_pend_id;
  v_post_appr_id := v_post_pend_id;

  -- V-22: Community moderator can record 'approve' action for community post
  insert into public.moderation_actions (moderator_id, target_type, target_id, action, reason)
  values (v_adult_b, 'post', v_post_appr_id::text::uuid, 'approve', 'Approved community update');

  -- V-22: Community moderator CANNOT forge a report-linked moderation_action
  v_raised := false;
  begin
    insert into public.moderation_actions (report_id, moderator_id, target_type, target_id, action, reason)
    values (v_report_id, v_adult_b, 'post', v_post_appr_id, 'remove', 'Forged report link');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-22: non-platform moderator inserted report-linked moderation_action';
  end if;

  -- Author can edit their approved post, then platform mod removes another post and author cannot restore it
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_learner::text)::text, true);
  execute 'set local role authenticated';

  update public.posts set body = 'Learner build update edited cleanly' where id = v_post_appr_id;

  -- Create a post that gets removed
  insert into public.posts (author_id, community_id, body, visibility)
  values (v_learner, null, 'Post to be removed', 'public')
  returning id into v_post_rem_id;

  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_plat_mod::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_plat_mod::text)::text, true);
  execute 'set local role authenticated';

  update public.posts set moderation_status = 'removed' where id = v_post_rem_id;

  -- V-22: Platform mod can record report resolution audit
  insert into public.moderation_actions (report_id, moderator_id, target_type, target_id, action, reason)
  values (v_report_id, v_plat_mod, 'post', v_post_rem_id, 'remove', 'Removed by safety team');

  -- Author cannot edit or restore removed post
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_learner::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    update public.posts set moderation_status = 'approved', body = 'Restored!' where id = v_post_rem_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-12: author restored removed post';
  end if;

  -- V-22: Ordinary learner cannot insert forged moderation_actions row
  v_raised := false;
  begin
    insert into public.moderation_actions (moderator_id, target_type, target_id, action, reason)
    values (v_learner, 'post', v_post_appr_id, 'remove', 'Forged audit log');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-22: ordinary user inserted moderation_actions row';
  end if;

  -- ==========================================================================
  -- V-21 TESTS: Community Discussions Pin/Lock/Edit Guards & Follows Blocks
  -- ==========================================================================
  -- Ordinary active member (v_learner) cannot start a pinned or locked discussion
  v_raised := false;
  begin
    insert into public.community_discussions (community_id, author_id, title, body, is_pinned)
    values (v_pub_comm_id, v_learner, 'Pin attempt', 'Should fail', true);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-21: ordinary member created pinned discussion';
  end if;

  insert into public.community_discussions (community_id, author_id, title, body)
  values (v_pub_comm_id, v_learner, 'Servo PID tuning', 'How do we dampen overshoot?')
  returning id into v_disc_id;

  v_raised := false;
  begin
    update public.community_discussions set is_pinned = true where id = v_disc_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-21: ordinary member pinned own discussion';
  end if;

  -- Moderator (v_adult_b) can lock discussion, CANNOT rewrite author's title
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_b::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    update public.community_discussions set title = 'Hijacked title' where id = v_disc_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-21: moderator edited another member''s discussion title';
  end if;

  update public.community_discussions set is_locked = true, is_pinned = true where id = v_disc_id;

  -- Author cannot edit locked discussion
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_learner::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_learner::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    update public.community_discussions set body = 'Edit after lock' where id = v_disc_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-21: author edited locked discussion';
  end if;

  -- ==========================================================================
  -- V-15 TESTS: Comments Target Visibility, Lock Check, Blocks & Moderation
  -- ==========================================================================
  -- Cannot comment on locked discussion
  v_raised := false;
  begin
    insert into public.comments (author_id, target_type, target_id, body)
    values (v_learner, 'discussion', v_disc_id, 'Comment on locked thread');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-15: user commented on locked discussion';
  end if;

  -- Outsider cannot comment on private club post
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_outsider::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_outsider::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    insert into public.comments (author_id, target_type, target_id, body)
    values (v_outsider, 'post', v_post_priv_id, 'Sneaky comment on private club post');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-15: non-member commented on private community post';
  end if;

  -- Legitimate active member (v_adult_b) comments on approved public lab post
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_b::text)::text, true);
  execute 'set local role authenticated';

  insert into public.comments (author_id, target_type, target_id, body)
  values (v_adult_b, 'post', v_post_appr_id, 'Nice servo calibration!')
  returning id into v_comment_id;

  -- Community owner (v_adult_a) can moderate comment status, cannot edit comment body
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    update public.comments set body = 'Tampered comment' where id = v_comment_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-15: community moderator rewrote another user''s comment body';
  end if;

  update public.comments set moderation_status = 'removed' where id = v_comment_id;

  -- Comment author cannot restore removed comment
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_b::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    update public.comments set moderation_status = 'approved' where id = v_comment_id;
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-15: comment author restored removed comment';
  end if;

  -- ==========================================================================
  -- V-13 & V-21 TESTS: Messaging Pending/Declined Guards & Bidirectional Blocks
  -- ==========================================================================
  -- v_adult_a starts DM to v_adult_b as a non-follower (Migration 013: no follower
  -- relationship is required, so the recipient still enters as 'pending')
  execute 'reset role';
  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claims', '', true);
  update public.user_preferences set dm_permission = 'followers' where user_id = v_adult_b;

  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  select r.conversation_id into v_dm_pend_id
  from public.start_dm_conversation(v_adult_b, 'First greeting while pending') r;

  -- Sender CANNOT send a direct INSERT into messages while peer is still pending
  v_raised := false;
  begin
    insert into public.messages (conversation_id, sender_id, body)
    values (v_dm_pend_id, v_adult_a, 'Spam message 2 while pending');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-13: sender directly inserted message into pending DM';
  end if;

  -- Sender CANNOT spam additional messages via start_dm_conversation while peer is still pending
  v_raised := false;
  begin
    perform * from public.start_dm_conversation(v_adult_b, 'Second RPC greeting while pending');
  exception when raise_exception then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-13: sender bypassed pending DM limit via start_dm_conversation';
  end if;

  -- Recipient (v_adult_b) accepts DM, then messaging succeeds
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_b::text)::text, true);
  execute 'set local role authenticated';

  perform public.respond_to_conversation_invite(v_dm_pend_id, 'accepted');
  v_dm_acc_id := v_dm_pend_id;

  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  insert into public.messages (conversation_id, sender_id, body)
  values (v_dm_acc_id, v_adult_a, 'Accepted DM follow-up message');

  -- V-21 + V-13: Follow then Block -> follow auto-deleted, new follow blocked, DM read & insert blocked
  insert into public.follows (follower_id, following_id) values (v_adult_a, v_adult_b);
  insert into public.user_blocks (blocker_id, blocked_id) values (v_adult_a, v_adult_b);

  select count(*) into v_count
  from public.follows
  where (follower_id = v_adult_a and following_id = v_adult_b)
     or (follower_id = v_adult_b and following_id = v_adult_a);
  if v_count <> 0 then
    raise exception 'FAIL V-21: user_blocks insert did not clean up follows';
  end if;

  v_raised := false;
  begin
    insert into public.follows (follower_id, following_id) values (v_adult_a, v_adult_b);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-21: follow succeeded despite user_blocks';
  end if;

  select count(*) into v_count
  from public.messages
  where conversation_id = v_dm_acc_id;
  if v_count <> 0 then
    raise exception 'FAIL V-13: DM messages remained visible after user_blocks';
  end if;

  v_raised := false;
  begin
    insert into public.messages (conversation_id, sender_id, body)
    values (v_dm_acc_id, v_adult_a, 'Message after block');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-13: DM insert succeeded between blocked users';
  end if;

  -- Declined DM blocks further messages
  execute 'reset role';
  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claims', '', true);
  update public.user_preferences set dm_permission = 'followers' where user_id = v_mentor;

  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  select r.conversation_id into v_dm_decl_id
  from public.start_dm_conversation(v_mentor, 'Hello mentor') r;

  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_mentor::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_mentor::text)::text, true);
  execute 'set local role authenticated';

  perform public.respond_to_conversation_invite(v_dm_decl_id, 'declined');

  execute 'reset role';
  perform set_config('request.jwt.claim.sub', v_adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_adult_a::text)::text, true);
  execute 'set local role authenticated';

  v_raised := false;
  begin
    insert into public.messages (conversation_id, sender_id, body)
    values (v_dm_decl_id, v_adult_a, 'Direct insert after decline');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL V-13: DM insert succeeded after recipient declined';
  end if;

  -- Group conversation creation + messaging still works cleanly
  insert into public.conversations (type, title, created_by)
  values ('group', 'Phase 2 Study Group', v_adult_a)
  returning id into v_group_id;

  insert into public.messages (conversation_id, sender_id, body)
  values (v_group_id, v_adult_a, 'Welcome to the study group!');

  -- ==========================================================================
  -- V-14 delete_own_account() TRUSTED RPC SOFT-DELETE FALLBACK CHECK
  -- ==========================================================================
  -- v_adult_a created communities / posts / conversations with RESTRICT/ON DELETE references;
  -- verify delete_own_account() succeeds cleanly (either hard delete or trusted soft-delete)
  perform public.delete_own_account();

  raise notice 'ALL PHASE 2 (MIGRATION 009) RUNTIME CHECKS PASSED (transaction will roll back).';
end;
$$;

rollback;
