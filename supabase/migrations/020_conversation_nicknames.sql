-- ============================================================================
-- TechTotsGen — Migration 020: Per-Chat Nicknames
-- ============================================================================
-- IMPORTANT:
--   * Preserves migrations 001 through 019 without modifying history.
--   * Lets members give someone a personalized nickname inside a chat.
--     Any participant of the conversation can set, edit, or clear the
--     nickname for another participant.
--   * Row access is limited to members of the conversation through the
--     existing public.is_conversation_member helper.
-- ============================================================================

create table if not exists public.conversation_nicknames (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  updated_by uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (conversation_id, target_user_id)
);

alter table public.conversation_nicknames enable row level security;

drop policy if exists "conversation_nicknames_select_member" on public.conversation_nicknames;
create policy "conversation_nicknames_select_member" on public.conversation_nicknames
  for select using (
    public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists "conversation_nicknames_insert_member" on public.conversation_nicknames;
create policy "conversation_nicknames_insert_member" on public.conversation_nicknames
  for insert with check (
    public.is_conversation_member(conversation_id, auth.uid())
    and updated_by = auth.uid()
    and exists (
      select 1 from public.conversation_participants cp
      where cp.conversation_id = conversation_nicknames.conversation_id
        and cp.user_id = conversation_nicknames.target_user_id
    )
  );

drop policy if exists "conversation_nicknames_update_member" on public.conversation_nicknames;
create policy "conversation_nicknames_update_member" on public.conversation_nicknames
  for update
  using (public.is_conversation_member(conversation_id, auth.uid()))
  with check (
    public.is_conversation_member(conversation_id, auth.uid())
    and updated_by = auth.uid()
  );

drop policy if exists "conversation_nicknames_delete_member" on public.conversation_nicknames;
create policy "conversation_nicknames_delete_member" on public.conversation_nicknames
  for delete using (
    public.is_conversation_member(conversation_id, auth.uid())
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.conversation_nicknames;
    exception
      when duplicate_object then null;
    end;
  end if;
end $$;
