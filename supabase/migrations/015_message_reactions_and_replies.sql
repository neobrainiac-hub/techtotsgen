-- ============================================================================
-- TechTotsGen — Migration 015: Message Reactions & Replies
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 014 without modifying history.
--   * Adds reply_to_message_id on messages so a message can quote an earlier
--     message in the same conversation.
--   * Adds message_reactions (one row per user + message + emoji) with RLS
--     tied to the parent message's visibility (participants / community).
--   * Realtime streams reaction changes so open threads update live.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Reply-to-message support
-- ----------------------------------------------------------------------------
alter table public.messages
  add column if not exists reply_to_message_id uuid references public.messages(id) on delete set null;

create index if not exists idx_messages_reply_to
  on public.messages (reply_to_message_id)
  where reply_to_message_id is not null;

create or replace function public.guard_message_reply_target()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.reply_to_message_id is null then
    return new;
  end if;

  if not exists (
    select 1
    from public.messages parent
    where parent.id = new.reply_to_message_id
      and parent.conversation_id is not distinct from new.conversation_id
      and parent.community_id is not distinct from new.community_id
  ) then
    raise exception 'Replied message must belong to the same conversation.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_message_reply_target() from public, anon, authenticated;

drop trigger if exists trg_guard_message_reply_target on public.messages;
create trigger trg_guard_message_reply_target
  before insert on public.messages
  for each row execute function public.guard_message_reply_target();

-- ----------------------------------------------------------------------------
-- 2. Message reactions table
-- ----------------------------------------------------------------------------
create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (pg_catalog.char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);

create index if not exists idx_message_reactions_message
  on public.message_reactions (message_id);

alter table public.message_reactions replica identity full;
alter table public.message_reactions enable row level security;

revoke all on table public.message_reactions from public, anon;
grant select, insert, delete on table public.message_reactions to authenticated;

-- Visibility follows the parent message's RLS (participants / community members).
drop policy if exists "message_reactions_select_visible" on public.message_reactions;
create policy "message_reactions_select_visible" on public.message_reactions
  for select using (
    exists (
      select 1
      from public.messages m
      where m.id = message_reactions.message_id
    )
  );

drop policy if exists "message_reactions_insert_own" on public.message_reactions;
create policy "message_reactions_insert_own" on public.message_reactions
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.messages m
      where m.id = message_reactions.message_id
    )
  );

drop policy if exists "message_reactions_delete_own" on public.message_reactions;
create policy "message_reactions_delete_own" on public.message_reactions
  for delete using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. Live reaction updates
-- ----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.message_reactions;
exception
  when duplicate_object then null;
end $$;
