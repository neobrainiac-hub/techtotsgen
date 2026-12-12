-- ============================================================================
-- TechTotsGen — Phase 9: Profile, Settings, Safety Blocks & Support Policies
-- ============================================================================

-- 1. Extended Accessibility & Presence columns on user_preferences
alter table public.user_preferences
  add column if not exists always_show_captions boolean not null default true,
  add column if not exists show_online_status boolean not null default true;

-- 2. User Blocks RLS Policies (allow users to read, block, and unblock)
drop policy if exists "user_blocks_select_own" on public.user_blocks;
create policy "user_blocks_select_own" on public.user_blocks
  for select using (auth.uid() = blocker_id);

drop policy if exists "user_blocks_insert_own" on public.user_blocks;
create policy "user_blocks_insert_own" on public.user_blocks
  for insert with check (auth.uid() = blocker_id and auth.uid() <> blocked_id);

drop policy if exists "user_blocks_delete_own" on public.user_blocks;
create policy "user_blocks_delete_own" on public.user_blocks
  for delete using (auth.uid() = blocker_id);

-- 3. Support Tickets table & RLS policies
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at timestamptz not null default now()
);

alter table public.support_tickets enable row level security;

drop policy if exists "support_tickets_insert_own" on public.support_tickets;
create policy "support_tickets_insert_own" on public.support_tickets
  for insert with check (auth.uid() = user_id);

drop policy if exists "support_tickets_select_own_or_mod" on public.support_tickets;
create policy "support_tickets_select_own_or_mod" on public.support_tickets
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.platform_role in ('moderator', 'admin')
    )
  );

-- 4. Moderation policies on reports & moderation_actions
alter table public.reports
  drop constraint if exists reports_target_type_check;

alter table public.reports
  add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'video', 'user', 'community', 'message', 'general'));

drop policy if exists "reports_update_mod" on public.reports;
create policy "reports_update_mod" on public.reports
  for update using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.platform_role in ('moderator', 'admin')
    )
  );

drop policy if exists "moderation_actions_select_mod" on public.moderation_actions;
create policy "moderation_actions_select_mod" on public.moderation_actions
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.platform_role in ('moderator', 'admin')
    )
  );

drop policy if exists "moderation_actions_insert_mod" on public.moderation_actions;
create policy "moderation_actions_insert_mod" on public.moderation_actions
  for insert with check (
    auth.uid() = moderator_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.platform_role in ('moderator', 'admin')
    )
  );

-- 5. Safe Self-Service Account Deletion RPC
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required to delete your account.';
  end if;

  begin
    delete from auth.users where id = v_uid;
  exception
    when foreign_key_violation then
      update public.profiles
      set
        status = 'deleted',
        display_name = 'Deleted Builder',
        first_name = '',
        last_name = '',
        bio = '',
        avatar_url = null,
        date_of_birth = null,
        onboarding_completed = false
      where id = v_uid;
  end;
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
