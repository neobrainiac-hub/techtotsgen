-- ============================================================================
-- 018 — Community chatrooms
-- ----------------------------------------------------------------------------
-- Stores each community's chatroom list on the community row so moderators can
-- create, rename and delete rooms. Existing channel messages keep using
-- messages.channel_name; a room's `id` is the channel name slug.
-- ============================================================================

alter table public.communities
  add column if not exists chatrooms jsonb not null default '[]'::jsonb;

comment on column public.communities.chatrooms is
  'Ordered list of community chatrooms: [{"id":"hardware-lab","name":"hardware-lab"}].';
