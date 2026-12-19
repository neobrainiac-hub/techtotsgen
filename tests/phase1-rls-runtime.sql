-- ============================================================================
-- TechTotsGen — Phase 1 PostgreSQL RLS & Trigger Runtime Verification Suite
-- ============================================================================
-- Safety Guarantees:
--   * Executes exclusively inside BEGIN ... ROLLBACK (never commits changes).
--   * Refuses to run if synthetic test UUIDs collide with existing users.
--   * Must ONLY be run against an isolated local Postgres or staging database
--     with migrations 001..008 applied. NEVER run against production.
--
-- Usage:
--   psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f tests/phase1-rls-runtime.sql
-- ============================================================================

begin;

do $$
declare
  v_alice uuid := '11111111-1111-4111-8111-111111111111';
  v_bob   uuid := '22222222-2222-4222-8222-222222222222';
  v_carol uuid := '33333333-3333-4333-8333-333333333333';
  v_dave  uuid := '44444444-4444-4444-8444-444444444444';
  v_eve   uuid := '55555555-5555-4555-8555-555555555555';

  v_dm_id uuid;
  v_dm_id_2 uuid;
  v_dm_declined_id uuid;
  v_dm_reopened_id uuid;
  v_group_id uuid;
  v_comm_id uuid;
  v_priv_comm_id uuid;
  v_session_id uuid;
  v_project_id uuid;
  v_team_project_id uuid;
  v_sub_id uuid;
  v_sub_trim_id uuid;
  v_video_id uuid;
  v_video_trim_id uuid;
  v_post_public_id uuid;
  v_post_followers_id uuid;
  v_post_community_id uuid;
  v_post_mod_id uuid;

  v_count integer;
  v_bool boolean;
  v_status text;
  v_text text;
  v_raised boolean;
begin
  -- --------------------------------------------------------------------------
  -- 0. Safety check & fixture setup (migration/postgres context, no JWT)
  -- --------------------------------------------------------------------------
  if exists (
    select 1 from auth.users
    where id in (v_alice, v_bob, v_carol, v_dave, v_eve)
  ) then
    raise exception 'ABORT: Synthetic test UUIDs already exist in auth.users. Run only in an isolated test/staging DB.';
  end if;

  -- Verify Phase 1 prerequisite extensions & objects exist
  if not exists (select 1 from pg_namespace where nspname = 'private') then
    raise exception 'FAIL: private schema missing (migration 008 not applied)';
  end if;

  -- Verify HMAC-SHA256 256-bit key (64 hex chars) is provisioned
  select hmac_key into v_text
  from private.internal_guard_secrets
  where id = true;
  if v_text is null or v_text !~ '^[0-9a-f]{64}$' then
    raise exception 'FAIL: private.internal_guard_secrets.hmac_key is not a 64-hex-char CSPRNG key';
  end if;

  -- Verify private.is_service_or_admin_context() fails closed on unknown JWT roles & malformed claims
  if not private.is_service_or_admin_context() then
    raise exception 'FAIL: expected migration/DBA context without JWT claims to return true';
  end if;

  perform set_config('request.jwt.claim.role', 'service_role', true);
  if not private.is_service_or_admin_context() then
    raise exception 'FAIL: expected service_role JWT claim to return true';
  end if;

  perform set_config('request.jwt.claim.role', 'custom_admin', true);
  if private.is_service_or_admin_context() then
    raise exception 'FAIL: unknown non-empty JWT role bypassed is_service_or_admin_context()';
  end if;

  perform set_config('request.jwt.claim.role', 'authenticated', true);
  if private.is_service_or_admin_context() then
    raise exception 'FAIL: authenticated JWT role bypassed is_service_or_admin_context()';
  end if;

  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claims', 'not-valid-json', true);
  if private.is_service_or_admin_context() then
    raise exception 'FAIL: malformed request.jwt.claims bypassed is_service_or_admin_context()';
  end if;

  perform set_config('request.jwt.claims', '{"role":"moderator"}', true);
  if private.is_service_or_admin_context() then
    raise exception 'FAIL: moderator role inside request.jwt.claims bypassed is_service_or_admin_context()';
  end if;

  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claims', '', true);

  insert into auth.users (id, email)
  values
    (v_alice, 'alice.stage@techtotsgen.invalid'),
    (v_bob,   'bob.stage@techtotsgen.invalid'),
    (v_carol, 'carol.stage@techtotsgen.invalid'),
    (v_dave,  'dave.stage@techtotsgen.invalid'),
    (v_eve,   'eve.stage@techtotsgen.invalid');

  insert into public.profiles (id, username, display_name, is_minor, status)
  values
    (v_alice, 'alice_stg', 'Alice Stage', false, 'active'),
    (v_bob,   'bob_stg',   'Bob Stage',   false, 'active'),
    (v_carol, 'carol_stg', 'Carol Stage', false, 'active'),
    (v_dave,  'dave_stg',  'Dave Stage',  false, 'active'),
    (v_eve,   'eve_stg',   'Eve Minor',   true,  'active')
  on conflict (id) do update set
    username = excluded.username,
    display_name = excluded.display_name,
    is_minor = excluded.is_minor,
    status = 'active';

  insert into public.user_preferences (user_id, dm_permission)
  values
    (v_alice, 'everyone'),
    (v_bob,   'everyone'),
    (v_carol, 'everyone'),
    (v_dave,  'none'),
    (v_eve,   'everyone')
  on conflict (user_id) do update set dm_permission = excluded.dm_permission;

  -- --------------------------------------------------------------------------
  -- Switch into authenticated PostgREST-like execution context
  -- --------------------------------------------------------------------------
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', v_alice::text)::text,
    true
  );
  execute 'set local role authenticated';

  -- Helper macro pattern note: update both claim.sub and claims JSON on user switch.

  -- --------------------------------------------------------------------------
  -- TEST 1: Private schema & RLS bypass resistance
  -- --------------------------------------------------------------------------
  v_raised := false;
  begin
    perform 1 from private.internal_guard_secrets;
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: authenticated role accessed private.internal_guard_secrets';
  end if;

  v_raised := false;
  begin
    perform private.begin_trusted_rpc('respond_to_conversation_invite');
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: authenticated role invoked private.begin_trusted_rpc';
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 2: Conversations, DM atomicity, youth/DM-pref checks & invite guards
  -- --------------------------------------------------------------------------
  -- 2a. Authorized DM start + reuse (idempotent/atomic lookup)
  v_dm_id := public.start_dm_conversation('bob_stg', 'Hello Bob');
  v_dm_id_2 := public.start_dm_conversation('bob_stg', '');
  if v_dm_id <> v_dm_id_2 then
    raise exception 'FAIL: Expected start_dm_conversation to reuse existing DM thread';
  end if;

  -- 2b. DM recipient with dm_permission = 'none' (Dave) is rejected
  v_raised := false;
  begin
    perform public.start_dm_conversation('dave_stg', 'Hi Dave');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: start_dm_conversation bypassed dm_permission = none';
  end if;

  -- 2c. Youth Safeguard: non-mutual-follower minor (Eve) cannot be DMed
  v_raised := false;
  begin
    perform public.start_dm_conversation('eve_stg', 'Hi Eve');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: start_dm_conversation bypassed Youth Safeguard for minor';
  end if;

  -- Switch to Bob
  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  -- 2d. Pending recipient cannot send message into DM before accepting invite
  v_raised := false;
  begin
    perform public.start_dm_conversation('alice_stg', 'Bypassing invite');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Pending DM recipient sent message before accepting invite';
  end if;

  -- 2e. Direct UPDATE cannot self-accept invitation
  v_raised := false;
  begin
    update public.conversation_participants
    set request_status = 'accepted'
    where conversation_id = v_dm_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Direct UPDATE allowed Bob to self-accept conversation invite';
  end if;

  -- 2f. Spoofed GUC sig (short or 64-hex forged) cannot bypass trigger
  v_raised := false;
  begin
    perform pg_catalog.set_config('techtotsgen.rpc_tx_sig', repeat('a', 64), true);
    update public.conversation_participants
    set request_status = 'accepted'
    where conversation_id = v_dm_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  perform pg_catalog.set_config('techtotsgen.rpc_tx_sig', '', true);
  if not v_raised then
    raise exception 'FAIL: Forged 64-hex GUC bypassed conversation participant trigger';
  end if;

  -- 2g. Direct UPDATE cannot self-promote to conversation admin
  v_raised := false;
  begin
    update public.conversation_participants
    set role = 'admin'
    where conversation_id = v_dm_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Direct UPDATE allowed Bob to self-promote to conversation admin';
  end if;

  -- 2h. Direct UPDATE cannot reassign conversation_id, user_id, or joined_at
  v_raised := false;
  begin
    update public.conversation_participants
    set user_id = v_carol
    where conversation_id = v_dm_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Direct UPDATE allowed participant user_id reassignment';
  end if;

  v_raised := false;
  begin
    update public.conversation_participants
    set joined_at = now() - interval '2 days'
    where conversation_id = v_dm_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Direct UPDATE allowed participant joined_at mutation';
  end if;

  -- Participant cannot update another user's conversation_participants row
  v_raised := false;
  begin
    update public.conversation_participants
    set is_muted = true
    where conversation_id = v_dm_id and user_id = v_alice;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Participant updated another participant conversation settings';
  end if;

  -- 2i. Authorized self-update of personal fields (is_muted, last_read_at) succeeds
  update public.conversation_participants
  set is_muted = true, last_read_at = now()
  where conversation_id = v_dm_id and user_id = v_bob;

  -- 2j. Authorized invite acceptance via RPC succeeds
  perform public.respond_to_conversation_invite(v_dm_id, 'accepted');
  select request_status into v_status
  from public.conversation_participants
  where conversation_id = v_dm_id and user_id = v_bob;
  if v_status <> 'accepted' then
    raise exception 'FAIL: respond_to_conversation_invite did not update status to accepted';
  end if;

  -- 2j-bis. DM initiator Alice CANNOT modify group-only metadata on DM conversation
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);
  v_raised := false;
  begin
    update public.conversations
    set title = 'Hijacked DM Title', pinned_notice = 'Spam notice', require_invite_approval = false
    where id = v_dm_id;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: DM initiator modified group-only metadata on DM conversation';
  end if;

  -- 2j-ter. DM decline bypass blocked; explicit recipient initiation respects permissions
  v_dm_declined_id := public.start_dm_conversation('carol_stg', 'Hi Carol');

  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);
  perform public.respond_to_conversation_invite(v_dm_declined_id, 'declined');

  -- Sender Alice CANNOT bypass Carol's decline by calling start_dm_conversation again
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);
  v_raised := false;
  begin
    perform public.start_dm_conversation('carol_stg', 'Second attempt after decline');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Sender Alice bypassed declined DM invitation by creating another DM';
  end if;

  -- Recipient Carol CAN explicitly initiate contact back to Alice (re-opening the declined DM)
  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);
  v_dm_reopened_id := public.start_dm_conversation('alice_stg', 'Actually ready to chat');
  if v_dm_reopened_id <> v_dm_declined_id then
    raise exception 'FAIL: Expected recipient re-initiation to reuse existing DM thread';
  end if;

  -- If Carol subsequently changes dm_permission to 'none', Alice is blocked from messaging via start_dm_conversation
  update public.user_preferences set dm_permission = 'none' where user_id = v_carol;
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);
  v_raised := false;
  begin
    perform public.start_dm_conversation('carol_stg', 'After dm_permission=none');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: start_dm_conversation ignored updated dm_permission = none';
  end if;

  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);
  update public.user_preferences set dm_permission = 'everyone' where user_id = v_carol;

  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  -- 2k. Group creation, authorized invite, outsider block, and admin-field lock
  insert into public.conversations (type, title, created_by)
  values ('group', 'Bob Builders', v_bob)
  returning id into v_group_id;

  insert into public.conversation_participants (conversation_id, user_id, role, request_status)
  values (v_group_id, v_bob, 'admin', 'accepted');

  -- Group admin Bob CAN update group metadata (title, require_invite_approval)
  update public.conversations
  set title = 'Bob Builders Updated', require_invite_approval = false
  where id = v_group_id;

  -- Group admin Bob CAN invite adult Carol as pending member
  insert into public.conversation_participants (conversation_id, user_id, role, request_status)
  values (v_group_id, v_carol, 'member', 'pending');

  -- Group admin Bob CANNOT invite non-mutual minor Eve
  v_raised := false;
  begin
    insert into public.conversation_participants (conversation_id, user_id, role, request_status)
    values (v_group_id, v_eve, 'member', 'pending');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Group admin invited minor without mutual follow';
  end if;

  -- Group admin Bob CANNOT change conversations.type or created_by
  v_raised := false;
  begin
    update public.conversations
    set type = 'dm'
    where id = v_group_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Admin mutated conversations.type';
  end if;

  -- Outsider Dave CANNOT insert himself as admin into group
  perform set_config('request.jwt.claim.sub', v_dave::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_dave::text)::text, true);
  v_raised := false;
  begin
    insert into public.conversation_participants (conversation_id, user_id, role, request_status)
    values (v_group_id, v_dave, 'admin', 'accepted');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Outsider Dave inserted himself as group admin';
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 3: Community memberships, moderator limits, ownership & ban locks
  -- --------------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);

  insert into public.communities (slug, name, is_private, created_by)
  values ('sec-stage-pub', 'Stage Public Club', false, v_alice)
  returning id into v_comm_id;

  insert into public.communities (slug, name, is_private, created_by)
  values ('sec-stage-priv', 'Stage Private Club', true, v_alice)
  returning id into v_priv_comm_id;

  -- Bob, Carol, Dave join public community via RPC
  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);
  perform public.join_community(v_comm_id);

  -- Bob cannot join private community via RPC or direct INSERT
  v_raised := false;
  begin
    perform public.join_community(v_priv_comm_id);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Bob joined private community via RPC';
  end if;

  v_raised := false;
  begin
    insert into public.community_memberships (community_id, user_id, role, status)
    values (v_priv_comm_id, v_bob, 'member', 'active');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Bob joined private community via direct INSERT';
  end if;

  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);
  perform public.join_community(v_comm_id);

  perform set_config('request.jwt.claim.sub', v_dave::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_dave::text)::text, true);
  perform public.join_community(v_comm_id);

  -- 3a. Regular member Carol cannot self-promote to moderator
  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);
  v_raised := false;
  begin
    update public.community_memberships
    set role = 'moderator'
    where community_id = v_comm_id and user_id = v_carol;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Member Carol self-promoted to moderator';
  end if;

  -- Owner Alice promotes Bob and Dave to moderator (authorized)
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);
  update public.community_memberships
  set role = 'moderator'
  where community_id = v_comm_id and user_id in (v_bob, v_dave);

  -- Owner Alice CANNOT transfer 'owner' role via community_memberships
  v_raised := false;
  begin
    update public.community_memberships
    set role = 'owner'
    where community_id = v_comm_id and user_id = v_bob;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Owner role was assigned via community_memberships update';
  end if;

  -- Switch to Moderator Bob
  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  -- 3b. Moderator Bob CANNOT self-promote to owner
  v_raised := false;
  begin
    update public.community_memberships
    set role = 'owner'
    where community_id = v_comm_id and user_id = v_bob;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob self-promoted to owner';
  end if;

  -- 3c. Moderator Bob CANNOT promote member Carol to moderator
  v_raised := false;
  begin
    update public.community_memberships
    set role = 'moderator'
    where community_id = v_comm_id and user_id = v_carol;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob promoted member Carol to moderator';
  end if;

  -- 3d. Moderator Bob CANNOT demote or ban fellow moderator Dave
  v_raised := false;
  begin
    update public.community_memberships
    set role = 'member'
    where community_id = v_comm_id and user_id = v_dave;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob modified another moderator';
  end if;

  -- 3e. Moderator Bob CANNOT hijack communities.created_by OR change is_private/slug/name
  v_raised := false;
  begin
    update public.communities
    set created_by = v_bob
    where id = v_comm_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob hijacked communities.created_by';
  end if;

  v_raised := false;
  begin
    update public.communities
    set is_private = true
    where id = v_comm_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob changed community is_private setting';
  end if;

  v_raised := false;
  begin
    update public.communities
    set slug = 'hijacked-slug'
    where id = v_comm_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob changed community slug';
  end if;

  -- Authorized: Moderator Bob CAN toggle moderation settings (youth_safe_only, require_post_approval)
  update public.communities
  set youth_safe_only = true, require_post_approval = true
  where id = v_comm_id;

  -- Authorized: Owner Alice CAN toggle privacy & slug
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);
  update public.communities
  set is_private = true
  where id = v_comm_id;
  update public.communities
  set is_private = false
  where id = v_comm_id;

  -- Regular member Carol CANNOT modify youth_safe_only or require_post_approval
  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);
  v_raised := false;
  begin
    update public.communities
    set youth_safe_only = false, require_post_approval = false
    where id = v_comm_id;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Regular member Carol modified community moderation settings';
  end if;

  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  -- 3f. Authorized: Moderator Bob bans regular member Carol; Bob cannot unban Carol
  update public.community_memberships
  set status = 'banned'
  where community_id = v_comm_id and user_id = v_carol;

  v_raised := false;
  begin
    update public.community_memberships
    set status = 'active'
    where community_id = v_comm_id and user_id = v_carol;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob unbanned banned member Carol';
  end if;

  -- 3g. Banned Carol CANNOT delete ban row or rejoin via RPC or direct INSERT
  perform set_config('request.jwt.claim.sub', v_carol::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_carol::text)::text, true);

  delete from public.community_memberships
  where community_id = v_comm_id and user_id = v_carol;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: Banned Carol deleted her banned membership row';
  end if;

  v_raised := false;
  begin
    perform public.join_community(v_comm_id);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Banned Carol rejoined via join_community RPC';
  end if;

  v_raised := false;
  begin
    insert into public.community_memberships (community_id, user_id, role, status)
    values (v_comm_id, v_carol, 'member', 'active');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Banned Carol rejoined via direct INSERT';
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 4: Live session participants — role escalation & field protection
  -- --------------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);

  insert into public.live_sessions (host_id, title, scheduled_at)
  values (v_alice, 'Stage Classroom', now() + interval '1 day')
  returning id into v_session_id;

  -- Host Alice CANNOT enroll herself as moderator or participant, and must retain host role
  v_raised := false;
  begin
    insert into public.live_session_participants (session_id, user_id, role)
    values (v_session_id, v_alice, 'moderator');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Host Alice enrolled herself as moderator instead of host';
  end if;

  insert into public.live_session_participants (session_id, user_id, role)
  values (v_session_id, v_alice, 'host');

  v_raised := false;
  begin
    update public.live_session_participants
    set role = 'participant'
    where session_id = v_session_id and user_id = v_alice;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Host Alice downgraded herself to participant';
  end if;

  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  -- 4a. Participant cannot insert self as host or moderator
  v_raised := false;
  begin
    insert into public.live_session_participants (session_id, user_id, role)
    values (v_session_id, v_bob, 'host');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Participant inserted self as live host';
  end if;

  v_raised := false;
  begin
    insert into public.live_session_participants (session_id, user_id, role)
    values (v_session_id, v_bob, 'moderator');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Participant inserted self as live moderator';
  end if;

  -- Authorized participant join
  insert into public.live_session_participants (session_id, user_id, role)
  values (v_session_id, v_bob, 'participant');

  -- 4b. Participant cannot escalate self to moderator or alter joined_at/user_id
  v_raised := false;
  begin
    update public.live_session_participants
    set role = 'moderator'
    where session_id = v_session_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Participant escalated self to live moderator';
  end if;

  v_raised := false;
  begin
    update public.live_session_participants
    set joined_at = now() - interval '3 days'
    where session_id = v_session_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Participant altered protected joined_at';
  end if;

  -- 4c. Authorized participant field update (hand_raised, reminder_set)
  update public.live_session_participants
  set hand_raised = true, reminder_set = true
  where session_id = v_session_id and user_id = v_bob;

  -- 4d. Host Alice CAN promote Bob to moderator, CANNOT transfer host or change Bob's reminder_set or hand_raised
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);

  update public.live_session_participants
  set role = 'moderator'
  where session_id = v_session_id and user_id = v_bob;

  -- Promoted moderator Bob CAN toggle own hand_raised/reminder_set, CANNOT self-promote to host
  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  update public.live_session_participants
  set hand_raised = false
  where session_id = v_session_id and user_id = v_bob;

  v_raised := false;
  begin
    update public.live_session_participants
    set role = 'host'
    where session_id = v_session_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Moderator Bob escalated self to host';
  end if;

  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);

  v_raised := false;
  begin
    update public.live_session_participants
    set role = 'host'
    where session_id = v_session_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Host transferred host role to another participant';
  end if;

  v_raised := false;
  begin
    update public.live_session_participants
    set reminder_set = false
    where session_id = v_session_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Host modified another participant reminder_set';
  end if;

  v_raised := false;
  begin
    update public.live_session_participants
    set hand_raised = false
    where session_id = v_session_id and user_id = v_bob;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Host modified another participant hand_raised state';
  end if;

  v_raised := false;
  begin
    insert into public.live_session_participants (session_id, user_id, role, hand_raised)
    values (v_session_id, v_carol, 'participant', true);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Host inserted another participant with hand_raised = true';
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 5: Project submissions, URL validation & Watch media URL guards
  -- --------------------------------------------------------------------------
  insert into public.projects (owner_id, title, visibility)
  values (v_alice, 'Stage Rover Project', 'public')
  returning id into v_project_id;

  insert into public.projects (owner_id, title, visibility)
  values (v_alice, 'Stage Team Only Project', 'team')
  returning id into v_team_project_id;

  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  insert into public.project_memberships (project_id, user_id, role)
  values (v_project_id, v_bob, 'contributor');

  -- 5a. Reject unsafe artifact URLs on project_submissions
  v_raised := false;
  begin
    insert into public.project_submissions (project_id, submitted_by, artifact_url, notes, status)
    values (v_project_id, v_bob, 'javascript:alert(1)', 'XSS test', 'submitted');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: project_submissions accepted javascript: artifact_url';
  end if;

  v_raised := false;
  begin
    insert into public.project_submissions (project_id, submitted_by, artifact_url, notes, status)
    values (v_project_id, v_bob, 'https://', 'Malformed host', 'submitted');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: project_submissions accepted hostless https:// URL';
  end if;

  -- 5b. Contributor cannot insert pre-approved submission
  v_raised := false;
  begin
    insert into public.project_submissions (project_id, submitted_by, artifact_url, notes, status)
    values (v_project_id, v_bob, 'https://example.com/build.zip', 'Sneaky', 'approved');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Contributor inserted self-approved submission';
  end if;

  -- 5c. Authorized contributor submission + URL normalization + permitted content update
  insert into public.project_submissions (project_id, submitted_by, artifact_url, notes, status)
  values (v_project_id, v_bob, 'https://example.com/build.zip', 'Initial build', 'submitted')
  returning id into v_sub_id;

  insert into public.project_submissions (project_id, submitted_by, artifact_url, notes, status)
  values (v_project_id, v_bob, '  https://example.com/trimmed.zip  ', 'Trimmed URL', 'submitted')
  returning id into v_sub_trim_id;

  select artifact_url into v_text from public.project_submissions where id = v_sub_trim_id;
  if v_text <> 'https://example.com/trimmed.zip' then
    raise exception 'FAIL: Expected artifact_url to be trimmed before storage, got %', v_text;
  end if;

  update public.project_submissions
  set notes = 'Updated build notes', artifact_url = 'https://example.com/build-v2.zip'
  where id = v_sub_id;

  -- 5d. Contributor cannot self-approve or reassign ownership, project_id, or created_at
  v_raised := false;
  begin
    update public.project_submissions
    set status = 'approved'
    where id = v_sub_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Contributor self-approved submission via UPDATE';
  end if;

  v_raised := false;
  begin
    update public.project_submissions
    set submitted_by = v_alice
    where id = v_sub_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Contributor reassigned submitted_by';
  end if;

  v_raised := false;
  begin
    update public.project_submissions
    set created_at = now() - interval '7 days'
    where id = v_sub_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Contributor modified project_submissions.created_at';
  end if;

  v_raised := false;
  begin
    update public.project_submissions
    set project_id = v_team_project_id
    where id = v_sub_id;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Contributor reassigned project_submissions.project_id';
  end if;

  -- 5e. Lead Alice reviews and approves submission; afterwards Bob cannot edit approved submission
  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);
  update public.project_submissions
  set status = 'reviewed'
  where id = v_sub_id;

  update public.project_submissions
  set status = 'approved'
  where id = v_sub_id;

  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);
  v_raised := false;
  begin
    update public.project_submissions
    set notes = 'Post-approval tamper'
    where id = v_sub_id;
    get diagnostics v_count = row_count;
    if v_count = 0 then v_raised := true; end if;
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: Contributor edited already-approved submission';
  end if;

  -- 5f. Arbitrary-user role probing blocked for non-caller uid
  select public.is_project_lead(v_project_id, v_alice) into v_bool;
  if v_bool then
    raise exception 'FAIL: Authenticated user probed another user project lead role';
  end if;
  select public.is_conversation_member(v_dm_id, v_alice) into v_bool;
  if v_bool then
    raise exception 'FAIL: Authenticated user probed another user conversation membership';
  end if;

  -- 5g. Videos media URL validation & normalization (reject empty/javascript:/data:/traversal, trim & normalize blank thumbnail)
  v_raised := false;
  begin
    insert into public.videos (creator_id, title, video_url, thumbnail_url)
    values (v_bob, 'Bad Video', 'javascript:alert(1)', null);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: videos accepted javascript: video_url';
  end if;

  v_raised := false;
  begin
    insert into public.videos (creator_id, title, video_url, thumbnail_url)
    values (v_bob, 'Blank Video', '   ', null);
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: videos accepted whitespace-only video_url';
  end if;

  v_raised := false;
  begin
    insert into public.videos (creator_id, title, video_url, thumbnail_url)
    values (v_bob, 'Bad Thumb', 'https://cdn.example.com/v.mp4', '/assets/../../secret');
  exception when others then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: videos accepted path traversal thumbnail_url';
  end if;

  insert into public.videos (creator_id, title, video_url, thumbnail_url)
  values (v_bob, 'Good Video', 'https://cdn.example.com/v.mp4', '/src/assets/images/nigerian_watch_coding_1797094461972.jpg')
  returning id into v_video_id;

  insert into public.videos (creator_id, title, video_url, thumbnail_url)
  values (v_bob, 'Normalized Video', '  https://cdn.example.com/v2.mp4  ', '   ')
  returning id into v_video_trim_id;

  select video_url, thumbnail_url into v_text, v_status from public.videos where id = v_video_trim_id;
  if v_text <> 'https://cdn.example.com/v2.mp4' or v_status is not null then
    raise exception 'FAIL: Expected normalized video_url and NULL thumbnail_url, got % / %', v_text, v_status;
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 6: User blocks across ALL posts visibility & moderator branches
  -- --------------------------------------------------------------------------
  -- Bob follows Alice and is active moderator in v_comm_id
  insert into public.follows (follower_id, following_id)
  values (v_bob, v_alice);

  perform set_config('request.jwt.claim.sub', v_alice::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_alice::text)::text, true);

  insert into public.posts (author_id, body, visibility, moderation_status)
  values (v_alice, 'Public post', 'public', 'approved')
  returning id into v_post_public_id;

  insert into public.posts (author_id, body, visibility, moderation_status)
  values (v_alice, 'Followers post', 'followers', 'approved')
  returning id into v_post_followers_id;

  insert into public.posts (author_id, community_id, body, visibility, moderation_status)
  values (v_alice, v_comm_id, 'Community post', 'community', 'approved')
  returning id into v_post_community_id;

  insert into public.posts (author_id, community_id, body, visibility, moderation_status)
  values (v_alice, v_comm_id, 'Pending mod post', 'community', 'pending')
  returning id into v_post_mod_id;

  -- Before blocking: Bob sees all 4 posts
  perform set_config('request.jwt.claim.sub', v_bob::text, true);
  perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', v_bob::text)::text, true);

  select count(*) into v_count
  from public.posts
  where id in (v_post_public_id, v_post_followers_id, v_post_community_id, v_post_mod_id);
  if v_count <> 4 then
    raise exception 'FAIL: Before blocking, moderator Bob expected 4 posts, got %', v_count;
  end if;

  -- Bob blocks Alice -> Bob sees 0 across all 4 branches
  insert into public.user_blocks (blocker_id, blocked_id)
  values (v_bob, v_alice);

  select count(*) into v_count
  from public.posts
  where id in (v_post_public_id, v_post_followers_id, v_post_community_id, v_post_mod_id);
  if v_count <> 0 then
    raise exception 'FAIL: Blocked user Bob still saw % post(s) across visibility/mod branches', v_count;
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 7: Games & Achievements RLS (read allowed, all client writes blocked)
  -- --------------------------------------------------------------------------
  select count(*) into v_count from public.games;
  select count(*) into v_count from public.achievements;

  v_raised := false;
  begin
    insert into public.games (slug, title) values ('hacked-game', 'Hacked');
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: authenticated inserted into games';
  end if;

  v_raised := false;
  begin
    insert into public.achievements (slug, title, description) values ('hacked-ach', 'Hacked', 'x');
  exception when insufficient_privilege then
    v_raised := true;
  end;
  if not v_raised then
    raise exception 'FAIL: authenticated inserted into achievements';
  end if;

  -- --------------------------------------------------------------------------
  -- TEST 8: Anon RLS helper safety (public projects readable with team rows)
  -- --------------------------------------------------------------------------
  perform set_config('request.jwt.claim.role', 'anon', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';

  select count(*) into v_count
  from public.projects
  where id in (v_project_id, v_team_project_id);
  if v_count <> 1 then
    raise exception 'FAIL: Expected anon to read only the 1 public project without RLS helper error, got %', v_count;
  end if;

  raise notice 'ALL PHASE 1 POSTGRESQL RLS & TRIGGER RUNTIME CHECKS PASSED (transaction will roll back).';
end;
$$;

rollback;
