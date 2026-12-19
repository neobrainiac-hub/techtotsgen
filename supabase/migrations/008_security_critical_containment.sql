-- ============================================================================
-- TechTotsGen — Phase 1: Critical Containment Security Migration (Remediated)
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 007 without modifying history.
--   * Uses private schema helpers & transaction-bound HMAC-SHA256 RPC proofs
--     so SECURITY DEFINER trigger guards cannot be bypassed via current_user
--     mismatch or client-spoofed GUC flags.
--   * Hardens search_path = pg_catalog, public and removes arbitrary-user
--     role-probing RPC exposure.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. PRIVATE SECURITY INFRASTRUCTURE (NON-CLIENT-ACCESSIBLE)
-- ----------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.internal_guard_secrets (
  id boolean primary key default true check (id = true),
  hmac_key text not null
);
revoke all on table private.internal_guard_secrets from public, anon, authenticated;

-- Provision/rotate a 256-bit CSPRNG HMAC key (transaction-local proofs only;
-- rotation on migration safely invalidates any legacy non-HMAC secret).
create or replace function private.ensure_guard_secret()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_key text;
begin
  v_key := pg_catalog.encode(gen_random_bytes(32), 'hex');
  insert into private.internal_guard_secrets (id, hmac_key)
  values (true, v_key)
  on conflict (id) do update
    set hmac_key = excluded.hmac_key;
end;
$$;

revoke all on function private.ensure_guard_secret() from public, anon, authenticated;
select private.ensure_guard_secret();
drop function private.ensure_guard_secret();

create or replace function private.current_jwt_role()
returns text
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
declare
  v_role text;
  v_claims_raw text;
begin
  v_role := nullif(
    pg_catalog.btrim(coalesce(pg_catalog.current_setting('request.jwt.claim.role', true), '')),
    ''
  );
  if v_role is not null then
    return pg_catalog.lower(v_role);
  end if;

  v_claims_raw := nullif(
    pg_catalog.btrim(coalesce(pg_catalog.current_setting('request.jwt.claims', true), '')),
    ''
  );
  if v_claims_raw is not null then
    begin
      return pg_catalog.lower(coalesce(v_claims_raw::pg_catalog.jsonb ->> 'role', ''));
    exception
      when others then
        return '';
    end;
  end if;

  return '';
end;
$$;

revoke all on function private.current_jwt_role() from public, anon, authenticated;

create or replace function private.is_service_or_admin_context()
returns boolean
language plpgsql
security definer
stable
set search_path = pg_catalog, public
as $$
declare
  v_jwt_role text := private.current_jwt_role();
  v_local_role text := pg_catalog.lower(pg_catalog.btrim(coalesce(pg_catalog.current_setting('role', true), '')));
  v_claims_raw text := nullif(pg_catalog.btrim(coalesce(pg_catalog.current_setting('request.jwt.claims', true), '')), '');
  v_claim_sub text := nullif(pg_catalog.btrim(coalesce(pg_catalog.current_setting('request.jwt.claim.sub', true), '')), '');
begin
  -- Any local role switch to anon or authenticated must ALWAYS be guarded
  if v_local_role in ('authenticated', 'anon') then
    return false;
  end if;

  -- Deliberate server-side service_role requests
  if v_jwt_role = 'service_role' then
    return true;
  end if;

  -- Fail closed for EVERY non-empty JWT role other than service_role
  if v_jwt_role <> '' then
    return false;
  end if;

  -- Fail closed if any JWT claims or subject exist (including malformed JSON)
  if v_claims_raw is not null or v_claim_sub is not null or auth.uid() is not null then
    return false;
  end if;

  -- PostgREST always connects with session_user = 'authenticator'
  if pg_catalog.lower(session_user) in ('authenticator', 'anon', 'authenticated') then
    return false;
  end if;

  -- Fail closed if session switched to any non-owner/non-service local role
  if v_local_role not in ('', 'none', 'service_role', pg_catalog.lower(session_user)) then
    return false;
  end if;

  -- Direct DBA / migration / database-owner execution with no JWT claims
  return true;
end;
$$;

revoke all on function private.is_service_or_admin_context() from public, anon, authenticated;

create or replace function private.begin_trusted_rpc(p_op text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $$
declare
  v_key text;
  v_payload text;
  v_sig text;
begin
  select s.hmac_key into v_key
  from private.internal_guard_secrets s
  where s.id = true;

  if v_key is null or pg_catalog.length(v_key) <> 64 then
    raise exception 'Internal security guard key is not initialized.';
  end if;

  v_payload := pg_catalog.txid_current()::text
    || ':' || coalesce(auth.uid()::text, '')
    || ':' || coalesce(p_op, '');

  v_sig := pg_catalog.encode(
    hmac(
      pg_catalog.convert_to(v_payload, 'UTF8'),
      pg_catalog.decode(v_key, 'hex'),
      'sha256'
    ),
    'hex'
  );
  perform pg_catalog.set_config('techtotsgen.rpc_tx_sig', v_sig, true);
end;
$$;

revoke all on function private.begin_trusted_rpc(text) from public, anon, authenticated;

create or replace function private.end_trusted_rpc()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform pg_catalog.set_config('techtotsgen.rpc_tx_sig', '', true);
end;
$$;

revoke all on function private.end_trusted_rpc() from public, anon, authenticated;

create or replace function private.is_trusted_internal_rpc(p_op text)
returns boolean
language plpgsql
security definer
stable
set search_path = pg_catalog, public, extensions
as $$
declare
  v_key text;
  v_actual text := pg_catalog.lower(coalesce(pg_catalog.current_setting('techtotsgen.rpc_tx_sig', true), ''));
  v_payload text;
  v_expected_bytes bytea;
  v_actual_bytes bytea;
  v_diff integer := 0;
  i integer;
begin
  if v_actual !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  select s.hmac_key into v_key
  from private.internal_guard_secrets s
  where s.id = true;

  if v_key is null or pg_catalog.length(v_key) <> 64 then
    return false;
  end if;

  v_payload := pg_catalog.txid_current()::text
    || ':' || coalesce(auth.uid()::text, '')
    || ':' || coalesce(p_op, '');

  v_expected_bytes := hmac(
    pg_catalog.convert_to(v_payload, 'UTF8'),
    pg_catalog.decode(v_key, 'hex'),
    'sha256'
  );
  v_actual_bytes := pg_catalog.decode(v_actual, 'hex');

  if pg_catalog.octet_length(v_actual_bytes) <> 32
     or pg_catalog.octet_length(v_expected_bytes) <> 32 then
    return false;
  end if;

  for i in 0..31 loop
    v_diff := v_diff # (
      pg_catalog.get_byte(v_actual_bytes, i)
      # pg_catalog.get_byte(v_expected_bytes, i)
    );
  end loop;

  return v_diff = 0;
end;
$$;

revoke all on function private.is_trusted_internal_rpc(text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. POSTS VISIBILITY & USER BLOCKING ENFORCEMENT
-- ----------------------------------------------------------------------------
-- Fix operator precedence bug in 003 where `OR ... AND NOT EXISTS` allowed
-- blocked users to view moderator-visible or author-visible posts.

drop policy if exists "posts_select_visible" on public.posts;
create policy "posts_select_visible" on public.posts
  for select using (
    (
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
    )
    and not exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = posts.author_id)
         or (b.blocker_id = posts.author_id and b.blocked_id = auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 2. ENABLE RLS ON GAMES & ACHIEVEMENTS + LOCK CLIENT WRITES
-- ----------------------------------------------------------------------------

alter table public.games enable row level security;
alter table public.achievements enable row level security;

drop policy if exists "games_public_read" on public.games;
create policy "games_public_read" on public.games
  for select using (true);

drop policy if exists "achievements_public_read" on public.achievements;
create policy "achievements_public_read" on public.achievements
  for select using (true);

revoke insert, update, delete on public.games from anon, authenticated;
revoke insert, update, delete on public.achievements from anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. CONVERSATIONS & PARTICIPANTS CONTAINMENT + ATOMIC DM RPCS
-- ----------------------------------------------------------------------------

-- Lock down 004 helper so authenticated callers cannot probe arbitrary uids
create or replace function public.is_conversation_member(conv_id uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select uid is not null
  and (uid = auth.uid() or private.is_service_or_admin_context())
  and exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = conv_id and cp.user_id = uid
  );
$$;

revoke all on function public.is_conversation_member(uuid, uuid) from public;
grant execute on function public.is_conversation_member(uuid, uuid) to anon, authenticated;

-- Helper bound strictly to auth.uid() (no arbitrary-user probing)
create or replace function public.is_conversation_admin(conv_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and (
    exists (
      select 1 from public.conversations c
      where c.id = conv_id and c.created_by = auth.uid()
    )
    or exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = conv_id
        and cp.user_id = auth.uid()
        and cp.role = 'admin'
        and cp.request_status = 'accepted'
    )
  );
$$;

revoke all on function public.is_conversation_admin(uuid) from public;
grant execute on function public.is_conversation_admin(uuid) to anon, authenticated;

-- Direct client inserts into conversations are restricted to group chats;
-- DM threads are created exclusively through start_dm_conversation().
drop policy if exists "conversations_insert_own" on public.conversations;
create policy "conversations_insert_own" on public.conversations
  for insert with check (
    auth.uid() = created_by
    and type = 'group'
  );

drop policy if exists "conversations_update_admin" on public.conversations;
create policy "conversations_update_admin" on public.conversations
  for update
  using (
    type = 'group'
    and public.is_conversation_admin(id)
  )
  with check (
    type = 'group'
    and public.is_conversation_admin(id)
  );

-- Drop legacy 2-arg helper if present after policy update
drop function if exists public.is_conversation_admin(uuid, uuid);

create or replace function public.guard_conversation_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not private.is_service_or_admin_context()
     and not private.is_trusted_internal_rpc('start_dm_conversation') then
    if new.id is distinct from old.id
       or new.type is distinct from old.type
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Conversation type, identity, and creator cannot be changed.';
    end if;

    if old.type <> 'group' then
      raise exception 'Group-only metadata cannot be modified on direct conversations.';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_conversation_update() from public, anon, authenticated;

drop trigger if exists trg_guard_conversation_update on public.conversations;
create trigger trg_guard_conversation_update
  before update on public.conversations
  for each row execute function public.guard_conversation_update();

-- Prevent arbitrary joining, self-promotion to admin, or forced invite acceptance
drop policy if exists "cp_insert_safeguard" on public.conversation_participants;
create policy "cp_insert_safeguard" on public.conversation_participants
  for insert with check (
    (
      -- Group creator enrolling themselves when creating a new group conversation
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
    or (
      -- Group admin inviting another user into a group conversation
      public.is_conversation_admin(conversation_id)
      and user_id <> auth.uid()
      and role = 'member'
      and request_status = 'pending'
      and exists (
        select 1 from public.conversations c
        where c.id = conversation_id and c.type = 'group'
      )
      and not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = auth.uid() and b.blocked_id = conversation_participants.user_id)
           or (b.blocker_id = conversation_participants.user_id and b.blocked_id = auth.uid())
      )
      and (
        not exists (
          select 1 from public.profiles target
          where target.id = conversation_participants.user_id
            and target.is_minor = true
        )
        or exists (
          select 1 from public.follows f1
          join public.follows f2
            on f1.follower_id = f2.following_id
           and f1.following_id = f2.follower_id
          where f1.follower_id = auth.uid()
            and f1.following_id = conversation_participants.user_id
        )
      )
    )
  );

drop policy if exists "cp_update_own" on public.conversation_participants;
create policy "cp_update_own" on public.conversation_participants
  for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop trigger if exists trg_guard_conversation_participant_update on public.conversation_participants;
drop function if exists public.guard_conversation_participant_update();

create or replace function public.guard_conversation_participant_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_conv_type text;
  v_conv_creator uuid;
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if private.is_trusted_internal_rpc('start_dm_conversation') then
      return new;
    end if;

    select c.type, c.created_by
    into v_conv_type, v_conv_creator
    from public.conversations c
    where c.id = new.conversation_id;

    if v_conv_type is null then
      raise exception 'Conversation not found.';
    end if;

    if v_conv_type = 'dm' then
      raise exception 'Direct conversations must be created through the messaging workflow.';
    end if;

    if new.user_id = v_uid then
      if new.role <> 'admin'
         or new.request_status <> 'accepted'
         or v_conv_creator is distinct from v_uid then
        raise exception 'Self-enrollment as conversation admin is only permitted for the group creator.';
      end if;
    else
      if not public.is_conversation_admin(new.conversation_id)
         or new.role <> 'member'
         or new.request_status <> 'pending' then
        raise exception 'Only a conversation admin can invite members with pending status.';
      end if;
    end if;

    return new;
  end if;

  -- tg_op = 'UPDATE'
  if v_uid is null or old.user_id is distinct from v_uid then
    raise exception 'Participants can only update their own conversation membership settings.';
  end if;

  if new.conversation_id is distinct from old.conversation_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Conversation participant identity and join timestamp cannot be reassigned.';
  end if;

  if new.role is distinct from old.role then
    raise exception 'Direct modification of conversation role is not permitted.';
  end if;

  if new.request_status is distinct from old.request_status then
    if private.is_trusted_internal_rpc('respond_to_conversation_invite')
       and old.request_status = 'pending'
       and new.request_status in ('accepted', 'declined')
       and (pg_catalog.to_jsonb(new) - array['request_status'])
           is not distinct from
           (pg_catalog.to_jsonb(old) - array['request_status']) then
      return new;
    end if;

    if private.is_trusted_internal_rpc('start_dm_conversation')
       and old.request_status = 'declined'
       and new.request_status = 'accepted'
       and exists (
         select 1 from public.conversations c
         where c.id = old.conversation_id and c.type = 'dm'
       )
       and (pg_catalog.to_jsonb(new) - array['request_status'])
           is not distinct from
           (pg_catalog.to_jsonb(old) - array['request_status']) then
      return new;
    end if;

    raise exception 'Use the invitation response workflow to accept or decline a conversation.';
  end if;

  if (pg_catalog.to_jsonb(new) - array['is_muted', 'last_read_at'])
     is distinct from
     (pg_catalog.to_jsonb(old) - array['is_muted', 'last_read_at']) then
    raise exception 'Participants can only update their own mute or read status.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_conversation_participant_write() from public, anon, authenticated;

drop trigger if exists trg_guard_conversation_participant_write on public.conversation_participants;
create trigger trg_guard_conversation_participant_write
  before insert or update on public.conversation_participants
  for each row execute function public.guard_conversation_participant_write();

-- Safe, atomic server-side DM initiation RPC
create or replace function public.start_dm_conversation(
  p_target_username text,
  p_initial_message text default ''
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_username text;
  v_target record;
  v_pair_low uuid;
  v_pair_high uuid;
  v_lock_key bigint;
  v_dm_permission text := 'followers';
  v_is_mutual boolean := false;
  v_target_follows_caller boolean := false;
  v_existing_conv_id uuid;
  v_caller_status text;
  v_peer_status text;
  v_conv_id uuid;
  v_msg text;
begin
  if v_uid is null then
    raise exception 'Authentication required to start a direct message.';
  end if;

  v_clean_username := pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_target_username, '')), '^@+', '');
  if pg_catalog.length(v_clean_username) < 2 then
    raise exception 'Enter a valid recipient username.';
  end if;

  select p.id, p.is_minor, p.username, p.status
  into v_target
  from public.profiles p
  where pg_catalog.lower(p.username) = pg_catalog.lower(v_clean_username)
    and p.status = 'active'
  limit 1;

  if v_target.id is null then
    raise exception 'No member found with username @%.', v_clean_username;
  end if;

  if v_target.id = v_uid then
    raise exception 'Choose another member to message.';
  end if;

  -- Serialize concurrent DM creations between the same user pair
  v_pair_low := least(v_uid, v_target.id);
  v_pair_high := greatest(v_uid, v_target.id);
  v_lock_key := pg_catalog.hashtextextended('dm:' || v_pair_low::text || ':' || v_pair_high::text, 0);
  perform pg_catalog.pg_advisory_xact_lock(v_lock_key);

  if exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = v_uid and b.blocked_id = v_target.id)
       or (b.blocker_id = v_target.id and b.blocked_id = v_uid)
  ) then
    raise exception 'Direct messages are unavailable between blocked accounts.';
  end if;

  select coalesce(up.dm_permission, 'followers')
  into v_dm_permission
  from public.user_preferences up
  where up.user_id = v_target.id;

  if v_dm_permission = 'none' then
    raise exception 'This member is not accepting new direct messages right now.';
  end if;

  select exists (
    select 1
    from public.follows f1
    join public.follows f2
      on f1.follower_id = f2.following_id
     and f1.following_id = f2.follower_id
    where f1.follower_id = v_uid
      and f1.following_id = v_target.id
  ) into v_is_mutual;

  if v_target.is_minor and not v_is_mutual then
    raise exception 'Youth Safeguard Mode restricts new direct messages to mutual followers.';
  end if;

  if v_dm_permission = 'followers' then
    select exists (
      select 1 from public.follows f
      where f.follower_id = v_target.id
        and f.following_id = v_uid
    ) into v_target_follows_caller;

    if not v_target_follows_caller and not v_is_mutual then
      raise exception 'This member only accepts direct messages from people they follow.';
    end if;
  end if;

  -- Look up any existing DM thread between caller and target, including declined threads
  select
    c.id,
    cp_self.request_status,
    cp_peer.request_status
  into
    v_existing_conv_id,
    v_caller_status,
    v_peer_status
  from public.conversations c
  join public.conversation_participants cp_self
    on cp_self.conversation_id = c.id and cp_self.user_id = v_uid
  join public.conversation_participants cp_peer
    on cp_peer.conversation_id = c.id and cp_peer.user_id = v_target.id
  where c.type = 'dm'
  order by
    case
      when cp_self.request_status = 'accepted' and cp_peer.request_status = 'accepted' then 0
      when cp_peer.request_status = 'declined' then 1
      else 2
    end,
    c.created_at desc
  limit 1;

  -- Sender cannot bypass a recipient's declined DM decision by spawning a new DM thread
  if v_existing_conv_id is not null and v_peer_status = 'declined' then
    raise exception 'This member declined your direct message request.';
  end if;

  v_msg := pg_catalog.btrim(coalesce(p_initial_message, ''));

  perform private.begin_trusted_rpc('start_dm_conversation');
  begin
    if v_existing_conv_id is not null then
      v_conv_id := v_existing_conv_id;

      -- If the caller had previously declined this DM, initiating contact explicitly
      -- re-accepts their own participation (after passing all target safeguards above).
      if v_caller_status = 'declined' then
        update public.conversation_participants
        set request_status = 'accepted'
        where conversation_id = v_conv_id
          and user_id = v_uid
          and request_status = 'declined';

        v_caller_status := 'accepted';
      end if;
    else
      insert into public.conversations (type, created_by)
      values ('dm', v_uid)
      returning id into v_conv_id;

      insert into public.conversation_participants (conversation_id, user_id, role, request_status)
      values
        (v_conv_id, v_uid, 'admin', 'accepted'),
        (v_conv_id, v_target.id, 'member', 'pending');

      v_caller_status := 'accepted';
    end if;

    if pg_catalog.length(v_msg) > 0 then
      if v_caller_status is distinct from 'accepted'
         or not exists (
           select 1 from public.conversation_participants cp
           where cp.conversation_id = v_conv_id
             and cp.user_id = v_uid
             and cp.request_status = 'accepted'
         ) then
        raise exception 'Accept the conversation invitation before sending messages.';
      end if;

      insert into public.messages (conversation_id, sender_id, body)
      values (v_conv_id, v_uid, v_msg);
    end if;

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  return v_conv_id;
end;
$$;

revoke all on function public.start_dm_conversation(text, text) from public, anon;
grant execute on function public.start_dm_conversation(text, text) to authenticated;

create or replace function public.respond_to_conversation_invite(
  p_conversation_id uuid,
  p_decision text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_current_status text;
begin
  if v_uid is null then
    raise exception 'Authentication required.';
  end if;

  if p_decision not in ('accepted', 'declined') then
    raise exception 'Invalid invitation decision.';
  end if;

  select cp.request_status
  into v_current_status
  from public.conversation_participants cp
  where cp.conversation_id = p_conversation_id
    and cp.user_id = v_uid
  for update;

  if v_current_status is null then
    raise exception 'You are not an invited participant in this conversation.';
  end if;

  if v_current_status <> 'pending' then
    raise exception 'This conversation invitation has already been responded to.';
  end if;

  if p_decision = 'accepted' and exists (
    select 1
    from public.conversation_participants peer
    join public.user_blocks b
      on (b.blocker_id = v_uid and b.blocked_id = peer.user_id)
      or (b.blocker_id = peer.user_id and b.blocked_id = v_uid)
    where peer.conversation_id = p_conversation_id
      and peer.user_id <> v_uid
  ) then
    raise exception 'Cannot accept a conversation invitation with a blocked account.';
  end if;

  perform private.begin_trusted_rpc('respond_to_conversation_invite');
  begin
    update public.conversation_participants
    set request_status = p_decision
    where conversation_id = p_conversation_id
      and user_id = v_uid
      and request_status = 'pending';

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;
end;
$$;

revoke all on function public.respond_to_conversation_invite(uuid, text) from public, anon;
grant execute on function public.respond_to_conversation_invite(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 4. COMMUNITY MEMBERSHIPS, OWNERSHIP PROTECTION & SAFE JOIN RPC
-- ----------------------------------------------------------------------------

-- Helpers bound strictly to auth.uid() (no arbitrary-user probing)
create or replace function public.is_community_owner(comm_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and (
    exists (
      select 1 from public.communities c
      where c.id = comm_id and c.created_by = auth.uid()
    )
    or exists (
      select 1 from public.community_memberships cm
      where cm.community_id = comm_id
        and cm.user_id = auth.uid()
        and cm.role = 'owner'
        and cm.status = 'active'
    )
  );
$$;

revoke all on function public.is_community_owner(uuid) from public;
grant execute on function public.is_community_owner(uuid) to anon, authenticated;

create or replace function public.is_community_mod_or_owner(comm_id uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null
  and (
    exists (
      select 1 from public.communities c
      where c.id = comm_id and c.created_by = auth.uid()
    )
    or exists (
      select 1 from public.community_memberships cm
      where cm.community_id = comm_id
        and cm.user_id = auth.uid()
        and cm.role in ('owner', 'moderator')
        and cm.status = 'active'
    )
  );
$$;

revoke all on function public.is_community_mod_or_owner(uuid) from public;
grant execute on function public.is_community_mod_or_owner(uuid) to anon, authenticated;

-- Protect communities.created_by from moderator takeover
drop policy if exists "communities_update_owner_mod" on public.communities;
create policy "communities_update_owner_mod" on public.communities
  for update
  using (public.is_community_mod_or_owner(id))
  with check (public.is_community_mod_or_owner(id));

create or replace function public.guard_community_update()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if not private.is_service_or_admin_context() then
    if new.id is distinct from old.id
       or new.created_by is distinct from old.created_by
       or new.created_at is distinct from old.created_at then
      raise exception 'Community ownership and identity cannot be reassigned.';
    end if;

    if auth.uid() is null or not public.is_community_mod_or_owner(old.id) then
      raise exception 'Only community owners or active moderators can update community settings.';
    end if;

    if not public.is_community_owner(old.id) then
      if new.slug is distinct from old.slug
         or new.is_private is distinct from old.is_private
         or new.name is distinct from old.name
         or new.description is distinct from old.description
         or new.category is distinct from old.category
         or new.cover_url is distinct from old.cover_url
         or (pg_catalog.to_jsonb(new) - array['youth_safe_only', 'require_post_approval'])
            is distinct from
            (pg_catalog.to_jsonb(old) - array['youth_safe_only', 'require_post_approval']) then
        raise exception 'Only the community owner can change privacy, slug, or community identity settings.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_community_update() from public, anon, authenticated;

drop trigger if exists trg_guard_community_update on public.communities;
create trigger trg_guard_community_update
  before update on public.communities
  for each row execute function public.guard_community_update();

-- Update handle_new_community trigger function (from 003) with trusted RPC proof
create or replace function public.handle_new_community()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform private.begin_trusted_rpc('handle_new_community');
  begin
    insert into public.community_memberships (community_id, user_id, role, status)
    values (new.id, new.created_by, 'owner', 'active')
    on conflict (community_id, user_id) do update set
      role = 'owner',
      status = 'active';

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;
  return new;
end;
$$;

revoke all on function public.handle_new_community() from public, anon, authenticated;

drop policy if exists "community_memberships_insert_own" on public.community_memberships;
create policy "community_memberships_insert_own" on public.community_memberships
  for insert with check (
    auth.uid() = user_id
    and role = 'member'
    and status = 'active'
    and exists (
      select 1 from public.communities c
      where c.id = community_id and c.is_private = false
    )
    and not exists (
      select 1 from public.community_memberships existing
      where existing.community_id = community_memberships.community_id
        and existing.user_id = auth.uid()
        and existing.status = 'banned'
    )
  );

drop policy if exists "community_memberships_delete_own" on public.community_memberships;
create policy "community_memberships_delete_own" on public.community_memberships
  for delete using (
    auth.uid() = user_id
    and status <> 'banned'
    and role <> 'owner'
  );

drop policy if exists "community_memberships_mod_update" on public.community_memberships;
create policy "community_memberships_mod_update" on public.community_memberships
  for update
  using (
    role <> 'owner'
    and user_id <> auth.uid()
    and (
      public.is_community_owner(community_id)
      or (
        public.is_community_mod_or_owner(community_id)
        and role = 'member'
        and status <> 'banned'
      )
    )
  )
  with check (
    role in ('member', 'moderator')
    and user_id <> auth.uid()
    and (
      public.is_community_owner(community_id)
      or (
        public.is_community_mod_or_owner(community_id)
        and role = 'member'
      )
    )
  );

-- Drop legacy 2-arg helpers after policy updates
drop function if exists public.is_community_owner(uuid, uuid);
drop function if exists public.is_community_mod_or_owner(uuid, uuid);

create or replace function public.guard_community_membership_write()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_private boolean;
  v_is_banned boolean := false;
  v_is_owner boolean := false;
begin
  if private.is_service_or_admin_context() then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Community creation trigger enrolling creator as owner
    if private.is_trusted_internal_rpc('handle_new_community')
       and pg_catalog.pg_trigger_depth() > 1
       and new.role = 'owner'
       and new.status = 'active' then
      return new;
    end if;

    -- Trusted join_community RPC enforcing identical rules
    if private.is_trusted_internal_rpc('join_community')
       and new.user_id = v_uid
       and new.role = 'member'
       and new.status = 'active' then
      return new;
    end if;

    if new.user_id is distinct from v_uid then
      raise exception 'Cannot enroll another user into a community directly.';
    end if;

    if new.role <> 'member' or new.status <> 'active' then
      raise exception 'Direct community joins must use member role and active status.';
    end if;

    select c.is_private into v_is_private
    from public.communities c
    where c.id = new.community_id;

    if v_is_private is null then
      raise exception 'Community not found.';
    end if;
    if v_is_private then
      raise exception 'Private communities require an invitation to join.';
    end if;

    select exists (
      select 1 from public.community_memberships cm
      where cm.community_id = new.community_id
        and cm.user_id = new.user_id
        and cm.status = 'banned'
    ) into v_is_banned;

    if v_is_banned then
      raise exception 'You cannot rejoin this community because your membership was banned.';
    end if;

    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.status = 'banned' then
      raise exception 'Banned community membership records cannot be deleted.';
    end if;
    if old.role = 'owner' then
      raise exception 'Community owner membership cannot be deleted.';
    end if;
    if old.user_id is distinct from v_uid then
      raise exception 'Members can only leave their own community membership.';
    end if;
    return old;
  end if;

  -- tg_op = 'UPDATE'
  if private.is_trusted_internal_rpc('handle_new_community')
     and pg_catalog.pg_trigger_depth() > 1
     and new.role = 'owner'
     and new.status = 'active'
     and exists (
       select 1 from public.communities c
       where c.id = old.community_id and c.created_by = old.user_id
     ) then
    return new;
  end if;

  if new.community_id is distinct from old.community_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Community membership keys and join timestamp cannot be reassigned.';
  end if;

  if old.role = 'owner' or new.role = 'owner' then
    raise exception 'Community ownership cannot be modified or transferred via membership updates.';
  end if;

  if old.user_id = v_uid or new.user_id = v_uid then
    raise exception 'Members cannot modify their own community role or ban status.';
  end if;

  v_is_owner := public.is_community_owner(old.community_id);

  if not public.is_community_mod_or_owner(old.community_id) then
    raise exception 'Moderator or owner privileges required to update community memberships.';
  end if;

  if new.role is distinct from old.role and not v_is_owner then
    raise exception 'Only the community owner can assign or revoke moderator roles.';
  end if;

  if old.role = 'moderator' and not v_is_owner then
    raise exception 'Only the community owner can manage existing moderators.';
  end if;

  if old.status = 'banned' and new.status is distinct from old.status and not v_is_owner then
    raise exception 'Only the community owner can restore a banned membership.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_community_membership_write() from public, anon, authenticated;

drop trigger if exists trg_guard_community_membership_write on public.community_memberships;
create trigger trg_guard_community_membership_write
  before insert or update or delete on public.community_memberships
  for each row execute function public.guard_community_membership_write();

create or replace function public.join_community(p_community_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_private boolean;
  v_existing_status text;
  v_lock_key bigint;
begin
  if v_uid is null then
    raise exception 'Authentication required to join a community.';
  end if;

  v_lock_key := pg_catalog.hashtextextended('comm_join:' || p_community_id::text || ':' || v_uid::text, 0);
  perform pg_catalog.pg_advisory_xact_lock(v_lock_key);

  select c.is_private
  into v_is_private
  from public.communities c
  where c.id = p_community_id;

  if v_is_private is null then
    raise exception 'Community not found.';
  end if;

  select cm.status
  into v_existing_status
  from public.community_memberships cm
  where cm.community_id = p_community_id
    and cm.user_id = v_uid
  for update;

  if v_existing_status = 'banned' then
    raise exception 'You cannot rejoin this community because your membership was banned.';
  end if;

  if v_existing_status in ('active', 'pending') then
    return v_existing_status;
  end if;

  if v_is_private then
    raise exception 'Private communities require an invitation to join.';
  end if;

  perform private.begin_trusted_rpc('join_community');
  begin
    insert into public.community_memberships (community_id, user_id, role, status)
    values (p_community_id, v_uid, 'member', 'active');

    perform private.end_trusted_rpc();
  exception
    when others then
      perform private.end_trusted_rpc();
      raise;
  end;

  return 'active';
end;
$$;

revoke all on function public.join_community(uuid) from public, anon;
grant execute on function public.join_community(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. LIVE SESSION PARTICIPANT ROLE & FIELD LOCKDOWN
-- ----------------------------------------------------------------------------

drop policy if exists "live_participants_insert_own" on public.live_session_participants;
create policy "live_participants_insert_own" on public.live_session_participants
  for insert with check (
    (
      auth.uid() = user_id
      and (
        (
          role = 'participant'
          and not exists (
            select 1 from public.live_sessions ls
            where ls.id = session_id and ls.host_id = auth.uid()
          )
        )
        or (
          role = 'host'
          and exists (
            select 1 from public.live_sessions ls
            where ls.id = session_id and ls.host_id = auth.uid()
          )
        )
      )
    )
    or (
      user_id <> auth.uid()
      and role in ('participant', 'moderator')
      and exists (
        select 1 from public.live_sessions ls
        where ls.id = session_id and ls.host_id = auth.uid()
      )
    )
  );

drop policy if exists "live_participants_update_own" on public.live_session_participants;
create policy "live_participants_update_own" on public.live_session_participants
  for update
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.live_sessions ls
      where ls.id = live_session_participants.session_id and ls.host_id = auth.uid()
    )
  )
  with check (
    (
      auth.uid() = user_id
      and (
        (
          role in ('participant', 'moderator')
          and not exists (
            select 1 from public.live_sessions ls
            where ls.id = session_id and ls.host_id = auth.uid()
          )
        )
        or (
          role = 'host'
          and exists (
            select 1 from public.live_sessions ls
            where ls.id = session_id and ls.host_id = auth.uid()
          )
        )
      )
    )
    or (
      user_id <> auth.uid()
      and role in ('participant', 'moderator')
      and exists (
        select 1 from public.live_sessions ls
        where ls.id = session_id and ls.host_id = auth.uid()
      )
    )
  );

create or replace function public.guard_live_participant_role()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_host boolean := false;
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Authentication required to manage live session participants.';
  end if;

  select exists (
    select 1 from public.live_sessions ls
    where ls.id = new.session_id and ls.host_id = v_uid
  ) into v_is_host;

  if tg_op = 'INSERT' then
    if new.user_id = v_uid then
      if v_is_host then
        if new.role <> 'host' then
          raise exception 'Session hosts must enroll with the host role.';
        end if;
      elsif new.role <> 'participant' then
        raise exception 'Participants cannot self-assign host or moderator privileges.';
      end if;
      return new;
    end if;

    if not v_is_host then
      raise exception 'Cannot enroll another user into a live session.';
    end if;

    if new.role not in ('participant', 'moderator') then
      raise exception 'Session hosts can only enroll other users as participant or moderator.';
    end if;

    if coalesce(new.hand_raised, false) or coalesce(new.reminder_set, false) then
      raise exception 'Participant hand-raised and reminder preferences must be controlled by the participant.';
    end if;

    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.session_id is distinct from old.session_id
     or new.user_id is distinct from old.user_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Live participant identity, session association, and join timestamp cannot be reassigned.';
  end if;

  if old.user_id = v_uid then
    if v_is_host then
      if new.role <> 'host' then
        raise exception 'Session hosts must retain the host role.';
      end if;
    elsif new.role is distinct from old.role then
      raise exception 'Participants cannot assign or escalate their own session role.';
    end if;

    if (pg_catalog.to_jsonb(new) - array['reminder_set', 'hand_raised', 'role'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['reminder_set', 'hand_raised', 'role']) then
      raise exception 'Participants can only modify their own live session preferences.';
    end if;
    return new;
  end if;

  -- Host managing another participant
  if not v_is_host then
    raise exception 'Only the session host can manage other live session participants.';
  end if;

  if new.role not in ('participant', 'moderator') then
    raise exception 'Host privileges cannot be transferred to another participant.';
  end if;

  if new.reminder_set is distinct from old.reminder_set then
    raise exception 'Participant reminder preferences cannot be modified by another user.';
  end if;

  if new.hand_raised is distinct from old.hand_raised then
    raise exception 'Participant hand-raised state can only be updated by the participant.';
  end if;

  if (pg_catalog.to_jsonb(new) - array['role'])
     is distinct from
     (pg_catalog.to_jsonb(old) - array['role']) then
    raise exception 'Session hosts can only update permitted participant roles.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_live_participant_role() from public, anon, authenticated;

drop trigger if exists trg_guard_live_participant_role on public.live_session_participants;
create trigger trg_guard_live_participant_role
  before insert or update on public.live_session_participants
  for each row execute function public.guard_live_participant_role();

-- ----------------------------------------------------------------------------
-- 6. PROJECT SUBMISSIONS, HELPER LOCKDOWN & MEDIA URL VALIDATION
-- ----------------------------------------------------------------------------

-- Lock down 005 project helpers so authenticated callers cannot probe arbitrary uids
create or replace function public.is_project_member(proj_id uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select uid is not null
  and (uid = auth.uid() or private.is_service_or_admin_context())
  and (
    exists (
      select 1 from public.projects p
      where p.id = proj_id and p.owner_id = uid
    )
    or exists (
      select 1 from public.project_memberships pm
      where pm.project_id = proj_id and pm.user_id = uid
    )
  );
$$;

revoke all on function public.is_project_member(uuid, uuid) from public;
grant execute on function public.is_project_member(uuid, uuid) to anon, authenticated;

create or replace function public.is_project_lead(proj_id uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select uid is not null
  and (uid = auth.uid() or private.is_service_or_admin_context())
  and (
    exists (
      select 1 from public.projects p
      where p.id = proj_id and p.owner_id = uid
    )
    or exists (
      select 1 from public.project_memberships pm
      where pm.project_id = proj_id and pm.user_id = uid and pm.role = 'lead'
    )
  );
$$;

revoke all on function public.is_project_lead(uuid, uuid) from public;
grant execute on function public.is_project_lead(uuid, uuid) to anon, authenticated;

drop policy if exists "project_submissions_insert_member" on public.project_submissions;
create policy "project_submissions_insert_member" on public.project_submissions
  for insert with check (
    auth.uid() = submitted_by
    and public.is_project_member(project_id, auth.uid())
    and (
      status = 'submitted'
      or public.is_project_lead(project_id, auth.uid())
    )
  );

drop policy if exists "project_submissions_update_lead" on public.project_submissions;
create policy "project_submissions_update_lead" on public.project_submissions
  for update
  using (
    public.is_project_lead(project_id, auth.uid())
    or (auth.uid() = submitted_by and status = 'submitted')
  )
  with check (
    public.is_project_lead(project_id, auth.uid())
    or (auth.uid() = submitted_by and status = 'submitted')
  );

create or replace function public.guard_project_submission()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_lead boolean := false;
begin
  if new.artifact_url is null or new.artifact_url ~ '[[:cntrl:]]' then
    raise exception 'Artifact URL must be a valid https:// or http:// link.';
  end if;

  new.artifact_url := pg_catalog.btrim(new.artifact_url);

  if new.artifact_url !~* '^https?://[^\s/$.?#].[^\s]*$' then
    raise exception 'Artifact URL must be a valid https:// or http:// link.';
  end if;

  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null then
    raise exception 'Authentication required to manage project submissions.';
  end if;

  v_is_lead := public.is_project_lead(new.project_id, v_uid);

  if tg_op = 'INSERT' then
    if new.submitted_by is distinct from v_uid then
      raise exception 'Project submissions must be attributed to the authenticated contributor.';
    end if;

    if new.status <> 'submitted' and not v_is_lead then
      raise exception 'Contributors cannot self-approve or pre-review project submissions.';
    end if;

    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.id is distinct from old.id
     or new.project_id is distinct from old.project_id
     or new.submitted_by is distinct from old.submitted_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Project submission ownership and creation metadata cannot be reassigned.';
  end if;

  if not v_is_lead then
    if new.status is distinct from old.status then
      raise exception 'Only a project lead can review or approve project submissions.';
    end if;

    if old.status <> 'submitted' or new.status <> 'submitted' then
      raise exception 'Contributors cannot modify reviewed or approved project submissions.';
    end if;

    if old.submitted_by is distinct from v_uid then
      raise exception 'Contributors can only edit their own pending submissions.';
    end if;

    if (pg_catalog.to_jsonb(new) - array['artifact_url', 'notes'])
       is distinct from
       (pg_catalog.to_jsonb(old) - array['artifact_url', 'notes']) then
      raise exception 'Contributors can only modify artifact_url and notes on pending submissions.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_project_submission() from public, anon, authenticated;

drop trigger if exists trg_guard_project_submission on public.project_submissions;
create trigger trg_guard_project_submission
  before insert or update on public.project_submissions
  for each row execute function public.guard_project_submission();

alter table public.project_submissions
  drop constraint if exists chk_project_submissions_artifact_url;
alter table public.project_submissions
  add constraint chk_project_submissions_artifact_url
  check (
    artifact_url !~ '[[:cntrl:]]'
    and artifact_url ~* '^https?://[^\s/$.?#].[^\s]*$'
  ) not valid;

create or replace function public.guard_video_media_urls()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.video_url is null or new.video_url ~ '[[:cntrl:]]' then
    raise exception 'Video URL must use https://, http://, or an approved asset path.';
  end if;

  new.video_url := pg_catalog.btrim(new.video_url);

  if new.video_url = ''
     or new.video_url ~ '(\.\.|\\)'
     or new.video_url !~* '^(https?://[^\s/$.?#].[^\s]*|/assets/[^\s]+|/src/assets/[^\s]+)$' then
    raise exception 'Video URL must use https://, http://, or an approved asset path.';
  end if;

  if new.thumbnail_url is not null then
    if new.thumbnail_url ~ '[[:cntrl:]]' then
      raise exception 'Thumbnail URL must use https://, http://, or an approved asset path.';
    end if;

    new.thumbnail_url := pg_catalog.btrim(new.thumbnail_url);

    if new.thumbnail_url = '' then
      new.thumbnail_url := null;
    elsif new.thumbnail_url ~ '(\.\.|\\)'
       or new.thumbnail_url !~* '^(https?://[^\s/$.?#].[^\s]*|/assets/[^\s]+|/src/assets/[^\s]+)$' then
      raise exception 'Thumbnail URL must use https://, http://, or an approved asset path.';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_video_media_urls() from public, anon, authenticated;

drop trigger if exists trg_guard_video_media_urls on public.videos;
create trigger trg_guard_video_media_urls
  before insert or update on public.videos
  for each row execute function public.guard_video_media_urls();

alter table public.videos
  drop constraint if exists chk_videos_video_url;
alter table public.videos
  add constraint chk_videos_video_url
  check (
    video_url !~ '[[:cntrl:]]'
    and video_url !~ '(\.\.|\\)'
    and video_url ~* '^(https?://[^\s/$.?#].[^\s]*|/assets/[^\s]+|/src/assets/[^\s]+)$'
  ) not valid;

alter table public.videos
  drop constraint if exists chk_videos_thumbnail_url;
alter table public.videos
  add constraint chk_videos_thumbnail_url
  check (
    thumbnail_url is null
    or (
      thumbnail_url !~ '[[:cntrl:]]'
      and thumbnail_url !~ '(\.\.|\\)'
      and thumbnail_url ~* '^(https?://[^\s/$.?#].[^\s]*|/assets/[^\s]+|/src/assets/[^\s]+)$'
    )
  ) not valid;
