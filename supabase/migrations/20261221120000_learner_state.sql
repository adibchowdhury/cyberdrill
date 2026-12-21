-- Simulator, scenario lab and Interview Academy saves, so they follow the learner to any device.
-- One row per save ("slot"): the browser storage key with the user id replaced by "~",
-- for example ls:cyberdrill:sims:linux-administration:~:<project>:v3 or idb:cyberdrill:sim:~:<machine>:v<n>.
-- value is the saved JSON text, or null when the learner reset that save.
-- Additive only: learner_progress (lessons, projects, last visit) is unchanged.
create table if not exists public.learner_state (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  value text,
  updated_at timestamptz not null default now(),
  primary key (user_id, key),
  constraint learner_state_key_format check (char_length(key) <= 200 and key ~ '^(ls|idb):cyberdrill:[A-Za-z0-9:._~-]+$'),
  -- A Windows Server machine is about 0.6 MB of JSON; leave room for growth.
  constraint learner_state_value_size check (value is null or octet_length(value) <= 4194304)
);

alter table public.learner_state enable row level security;

create policy "learner_state_select_own" on public.learner_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "learner_state_insert_own" on public.learner_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "learner_state_update_own" on public.learner_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "learner_state_delete_own" on public.learner_state
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Cap each learner's saves (1000 saves, 50 MB in all) so one account cannot fill the database.
-- Checked on insert and update, so growing an existing save counts too.
create or replace function public.learner_state_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  other_saves integer;
  other_bytes bigint;
begin
  select count(*), coalesce(sum(octet_length(s.value)), 0)
    into other_saves, other_bytes
    from public.learner_state s
    where s.user_id = new.user_id and s.key <> new.key;
  if other_saves >= 1000 then
    raise exception 'learner_state limit reached' using errcode = 'check_violation';
  end if;
  if other_bytes + coalesce(octet_length(new.value), 0) > 52428800 then
    raise exception 'learner_state size limit reached' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.learner_state_limit() from public, anon, authenticated;

create trigger learner_state_limit
  before insert or update on public.learner_state
  for each row execute function public.learner_state_limit();
