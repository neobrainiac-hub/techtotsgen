-- ============================================================================
-- TechTotsGen — Migration 016: Message Editing, Deletion & Media Attachments
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 015 without modifying history.
--   * edited_at / deleted_at let a sender revise or soft-delete their own
--     message. Deleted rows keep their place in the thread and render a
--     placeholder instead of the original text or attachment.
--   * attachment_kind records whether attachment_url holds an image, video or
--     audio file so the thread renders the right player.
--   * Senders may update/delete only their own messages (RLS + column grants).
--   * Forwarding reuses messages_insert_participant: a forwarded message is a
--     new message in the destination conversation.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Edit / delete / attachment metadata
-- ----------------------------------------------------------------------------
alter table public.messages
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists attachment_kind text;

alter table public.messages
  drop constraint if exists messages_attachment_kind_check;

alter table public.messages
  add constraint messages_attachment_kind_check
  check (attachment_kind is null or attachment_kind in ('image', 'video', 'audio'));

-- ----------------------------------------------------------------------------
-- 2. Senders own the edit/delete of their own messages
-- ----------------------------------------------------------------------------
drop policy if exists "messages_update_own" on public.messages;
create policy "messages_update_own" on public.messages
  for update using (auth.uid() = sender_id) with check (auth.uid() = sender_id);

drop policy if exists "messages_delete_own" on public.messages;
create policy "messages_delete_own" on public.messages
  for delete using (auth.uid() = sender_id);

-- Column-level update grant: a sender can revise content and soft-delete
-- markers, but can never move a message to another conversation or sender.
revoke update, delete on table public.messages from anon, authenticated;
grant update (body, attachment_url, attachment_kind, edited_at, deleted_at)
  on table public.messages to authenticated;
grant delete on table public.messages to authenticated;
