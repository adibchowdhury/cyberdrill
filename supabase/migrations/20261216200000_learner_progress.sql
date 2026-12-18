-- Learner progress saved to the account. One row per user; each user reaches only their own row.
create table if not exists public.learner_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  lessons jsonb not null default '{}'::jsonb,
  projects jsonb not null default '{}'::jsonb,
  last_visited jsonb,
  updated_at timestamptz not null default now(),
  constraint learner_progress_lessons_object check (jsonb_typeof(lessons) = 'object'),
  constraint learner_progress_projects_object check (jsonb_typeof(projects) = 'object'),
  constraint learner_progress_size check (pg_column_size(lessons) < 262144 and pg_column_size(projects) < 65536)
);

alter table public.learner_progress enable row level security;

create policy "learner_progress_select_own" on public.learner_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "learner_progress_insert_own" on public.learner_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "learner_progress_update_own" on public.learner_progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "learner_progress_delete_own" on public.learner_progress
  for delete to authenticated using ((select auth.uid()) = user_id);
