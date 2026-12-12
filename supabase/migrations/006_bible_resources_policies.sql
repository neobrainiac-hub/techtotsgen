-- ============================================================================
-- TechTotsGen — Phase 8: Bible & Learning Resources Policies + Metadata
-- ============================================================================

-- 1. Bible Reading Plans RLS, metadata, and idempotent baseline plans
alter table public.bible_reading_plans enable row level security;

alter table public.bible_reading_plans
  add column if not exists category text not null default 'Gospels',
  add column if not exists minutes_per_day integer not null default 5,
  add column if not exists daily_readings jsonb not null default '[]'::jsonb,
  add column if not exists participants_count integer not null default 0;

drop policy if exists "bible_plans_public_read" on public.bible_reading_plans;
create policy "bible_plans_public_read" on public.bible_reading_plans
  for select using (true);

insert into public.bible_reading_plans (
  slug,
  title,
  description,
  total_days,
  category,
  minutes_per_day,
  participants_count,
  daily_readings
)
values
  (
    'gospels-in-30-days',
    'Gospels in 30 Days',
    'Journey through key chapters of Matthew, Mark, Luke, and John with reflection prompts for builders and families.',
    30,
    'Gospels',
    6,
    1840,
    '[
      {"day": 1, "book": "Matthew", "chapter": 5, "summary": "The Beatitudes and living as salt and light."},
      {"day": 2, "book": "John", "chapter": 14, "summary": "Peace, purpose, and the promise of guidance."},
      {"day": 3, "book": "John", "chapter": 15, "summary": "The Vine and the Branches — staying rooted while creating."}
    ]'::jsonb
  ),
  (
    'foundations-of-wisdom',
    'Foundations of Wisdom',
    'Daily Proverbs & Psalms readings focused on discernment, patience, and faithful craftsmanship.',
    21,
    'Wisdom',
    4,
    1420,
    '[
      {"day": 1, "book": "Proverbs", "chapter": 3, "summary": "Trust, wisdom, and steady direction for daily decisions."},
      {"day": 2, "book": "Psalms", "chapter": 23, "summary": "Rest and confidence in the Good Shepherd."},
      {"day": 3, "book": "James", "chapter": 1, "summary": "Asking for wisdom and practicing what we learn."}
    ]'::jsonb
  ),
  (
    'creators-and-stewards',
    'Creators & Stewards',
    '14-day study exploring Genesis, Ephesians, and Philippians on purposeful making and team encouragement.',
    14,
    'Stewardship',
    5,
    915,
    '[
      {"day": 1, "book": "Genesis", "chapter": 1, "summary": "Order, light, and intentional creation."},
      {"day": 2, "book": "Philippians", "chapter": 4, "summary": "Gratitude, peace, and thinking on what is true and noble."},
      {"day": 3, "book": "1 Corinthians", "chapter": 13, "summary": "Patience, kindness, and building together in love."}
    ]'::jsonb
  )
on conflict (slug) do nothing;

-- 2. Learning Resources metadata & creator/educator policies
alter table public.resources
  add column if not exists format_detail text not null default '',
  add column if not exists author_label text not null default '',
  add column if not exists content_markdown text not null default '';

drop policy if exists "resources_insert_own" on public.resources;
create policy "resources_insert_own" on public.resources
  for insert with check (auth.uid() = author_id);

drop policy if exists "resources_update_own" on public.resources;
create policy "resources_update_own" on public.resources
  for update using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "resources_delete_own" on public.resources;
create policy "resources_delete_own" on public.resources
  for delete using (auth.uid() = author_id);

-- 3. Storage bucket for mentor/creator resource guides & PDFs
insert into storage.buckets (id, name, public)
values ('resource-files', 'resource-files', true)
on conflict (id) do nothing;

drop policy if exists "resource_files_public_read" on storage.objects;
create policy "resource_files_public_read" on storage.objects
  for select using (bucket_id = 'resource-files');

drop policy if exists "resource_files_auth_insert" on storage.objects;
create policy "resource_files_auth_insert" on storage.objects
  for insert with check (
    bucket_id = 'resource-files'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "resource_files_auth_update" on storage.objects;
create policy "resource_files_auth_update" on storage.objects
  for update using (
    bucket_id = 'resource-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "resource_files_auth_delete" on storage.objects;
create policy "resource_files_auth_delete" on storage.objects
  for delete using (
    bucket_id = 'resource-files'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
