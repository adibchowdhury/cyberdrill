-- Problems learners report from the top bar (components/layout/report-issue.tsx).
-- Learners can only add their own reports. Nobody can read them through the site: the owner reads them in the
-- Supabase dashboard and can mark them with `status`. Additive only: no other table changes.
create table if not exists public.issue_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  message text not null,
  page text,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  constraint issue_reports_kind check (kind in ('broken', 'lesson', 'project', 'other')),
  constraint issue_reports_message check (char_length(message) between 10 and 2000),
  constraint issue_reports_page check (page is null or (char_length(page) <= 300 and page like '/%')),
  constraint issue_reports_status check (status in ('new', 'fixed', 'closed'))
);

create index if not exists issue_reports_user_created on public.issue_reports (user_id, created_at);

alter table public.issue_reports enable row level security;

-- Only these columns can be sent. user_id, status and created_at always come from the defaults.
revoke all on table public.issue_reports from public, anon, authenticated;
grant insert (kind, message, page) on table public.issue_reports to authenticated;

create policy "issue_reports_insert_own" on public.issue_reports
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- At most 20 reports a day from one account, so nobody can fill the database.
-- Security definer because learners cannot read the table themselves.
create or replace function public.issue_reports_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.issue_reports r
    where r.user_id = new.user_id and r.created_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'issue_reports limit reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.issue_reports_limit() from public, anon, authenticated;

create trigger issue_reports_limit
  before insert on public.issue_reports
  for each row execute function public.issue_reports_limit();
