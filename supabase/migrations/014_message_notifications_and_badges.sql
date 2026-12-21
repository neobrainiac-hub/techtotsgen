-- ============================================================================
-- TechTotsGen — Migration 014: Message Notifications & Unread Badges
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 013 without modifying history.
--   * Every direct or group message now fans out a notification row to the
--     other participants, so the notification bell can list it and the chat
--     icon can show an unread badge.
--   * Notifications are written by a SECURITY DEFINER trigger because the
--     notifications table is owner-only under RLS (a sender cannot insert a
--     row for the recipient directly).
--   * Adds get_unread_message_count() for the chat badge and publishes the
--     notifications table to realtime so badges update live.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Message insert -> notification for every other participant
-- ----------------------------------------------------------------------------
create or replace function public.notify_message_recipients()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_sender_name text;
  v_snippet text;
  v_url text;
begin
  -- Community channel messages have no conversation thread to notify about.
  if new.conversation_id is null then
    return new;
  end if;

  select coalesce(nullif(pg_catalog.btrim(p.display_name), ''), p.username)
  into v_sender_name
  from public.profiles p
  where p.id = new.sender_id;

  v_sender_name := coalesce(v_sender_name, 'A member');
  v_snippet := pg_catalog.left(
    pg_catalog.regexp_replace(coalesce(new.body, ''), '\s+', ' ', 'g'),
    90
  );
  v_url := '/messages?conversation=' || new.conversation_id::text;

  insert into public.notifications (user_id, actor_id, type, title, reference_url)
  select
    cp.user_id,
    new.sender_id,
    case when cp.request_status = 'accepted' then 'message' else 'message_request' end,
    case
      when cp.request_status = 'accepted'
        then v_sender_name || ': ' || v_snippet
      else v_sender_name || ' sent you a message request'
    end,
    v_url
  from public.conversation_participants cp
  where cp.conversation_id = new.conversation_id
    and cp.user_id <> new.sender_id
    and cp.request_status <> 'declined'
    and cp.is_muted = false
    and not public.is_blocked_with(cp.user_id);

  return new;
end;
$$;

revoke all on function public.notify_message_recipients() from public, anon, authenticated;

drop trigger if exists trg_notify_message_recipients on public.messages;
create trigger trg_notify_message_recipients
  after insert on public.messages
  for each row execute function public.notify_message_recipients();

-- ----------------------------------------------------------------------------
-- 2. Unread message count for the chat icon badge
-- ----------------------------------------------------------------------------
create or replace function public.get_unread_message_count()
returns integer
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select coalesce(pg_catalog.count(*), 0)::integer
  from public.messages m
  join public.conversation_participants cp
    on cp.conversation_id = m.conversation_id
   and cp.user_id = auth.uid()
   and cp.request_status <> 'declined'
   and cp.is_muted = false
  where m.sender_id <> auth.uid()
    and m.created_at > coalesce(cp.last_read_at, cp.joined_at);
$$;

revoke all on function public.get_unread_message_count() from public, anon;
grant execute on function public.get_unread_message_count() to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Fast lookup for "mark this thread's notifications read"
-- ----------------------------------------------------------------------------
create index if not exists idx_notifications_user_reference
  on public.notifications (user_id, reference_url)
  where is_read = false;

-- ----------------------------------------------------------------------------
-- 4. Live badge updates
-- ----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
end $$;
