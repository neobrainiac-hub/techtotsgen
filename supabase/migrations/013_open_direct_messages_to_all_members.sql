-- ============================================================================
-- TechTotsGen — Migration 013: Open Direct Messages to All Members
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 012 without modifying history.
--   * Removes the Youth Safeguard mutual-follower requirement for direct
--     messages: any authenticated member can start a DM with any other active
--     member, and minors may accept direct messages from everyone.
--   * Non-follower recipient protections are preserved: bidirectional blocks,
--     dm_permission = 'none' (pause incoming DMs), pending message requests,
--     and declined-request protection.
--   * dm_permission now defaults to 'everyone'. Existing 'followers'
--     preferences are migrated to 'everyone' so DMs are open immediately.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. DM initiation no longer requires a follower relationship
-- ----------------------------------------------------------------------------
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
  v_dm_permission text := 'everyone';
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

  select p.id, p.username, p.status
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

  select coalesce(up.dm_permission, 'everyone')
  into v_dm_permission
  from public.user_preferences up
  where up.user_id = v_target.id;

  if v_dm_permission = 'none' then
    raise exception 'This member is not accepting new direct messages right now.';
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
      -- re-accepts their own participation.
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

-- ----------------------------------------------------------------------------
-- 2. Minors may choose "everyone" for direct messages
-- ----------------------------------------------------------------------------
create or replace function public.guard_user_preferences()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if private.is_service_or_admin_context() then
    return new;
  end if;

  if v_uid is null or new.user_id is distinct from v_uid then
    raise exception 'Users can only manage their own preferences.';
  end if;

  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'Preference ownership cannot be reassigned.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_user_preferences() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Profiles no longer force minor DM preferences back to 'followers'
-- ----------------------------------------------------------------------------
drop trigger if exists trg_sync_minor_user_preferences on public.profiles;
drop function if exists public.sync_minor_user_preferences();

-- ----------------------------------------------------------------------------
-- 4. Direct messages are open by default for new and existing members
-- ----------------------------------------------------------------------------
alter table public.user_preferences
  alter column dm_permission set default 'everyone';

update public.user_preferences
set dm_permission = 'everyone',
    updated_at = now()
where dm_permission = 'followers';
