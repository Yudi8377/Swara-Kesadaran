-- Swara Kesadaran — initial schema
-- Initial schema with trigger/policy guards for safer reruns.
-- Review current objects and RLS before running; table definitions use IF NOT EXISTS.

begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'Asia/Jakarta',
  ai_memory_consent boolean not null default false,
  ai_memory_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  note text check (note is null or char_length(note) <= 1000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mood text check (mood in ('Tenang', 'Baik', 'Biasa saja', 'Lebih sulit', 'Sulit')),
  sleep_hours numeric(4,1) check (sleep_hours is null or sleep_hours between 0 and 24),
  note text check (note is null or char_length(note) <= 1200),
  reflected_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('relaksasi', 'fokus', 'istirahat')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  created_at timestamptz not null default now(),
  check (completed_at is null or completed_at >= started_at)
);

-- Stores only user-approved summaries, not raw companion chat by default.
create table if not exists public.companion_memory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('goal', 'reflection_summary', 'preference')),
  summary text not null check (char_length(summary) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.affirmation_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  affirmation_key text not null,
  completed_on date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, affirmation_key, completed_on)
);

create index if not exists goals_user_id_idx on public.goals(user_id);
create index if not exists journal_entries_user_date_idx
  on public.journal_entries(user_id, reflected_at desc);
create index if not exists sessions_user_date_idx
  on public.sessions(user_id, started_at desc);
create index if not exists companion_memory_user_idx
  on public.companion_memory(user_id);
create index if not exists affirmation_completions_user_date_idx
  on public.affirmation_completions(user_id, completed_on desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists goals_set_updated_at on public.goals;
create trigger goals_set_updated_at
before update on public.goals
for each row execute function public.set_updated_at();

drop trigger if exists companion_memory_set_updated_at on public.companion_memory;
create trigger companion_memory_set_updated_at
before update on public.companion_memory
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.goals enable row level security;
alter table public.journal_entries enable row level security;
alter table public.sessions enable row level security;
alter table public.companion_memory enable row level security;
alter table public.affirmation_completions enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (auth.uid() = id);
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (auth.uid() = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_delete_own on public.profiles
  for delete to authenticated using (auth.uid() = id);

drop policy if exists goals_select_own on public.goals;
create policy goals_select_own on public.goals
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists goals_insert_own on public.goals;
create policy goals_insert_own on public.goals
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists goals_update_own on public.goals;
create policy goals_update_own on public.goals
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists goals_delete_own on public.goals;
create policy goals_delete_own on public.goals
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists journal_select_own on public.journal_entries;
create policy journal_select_own on public.journal_entries
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists journal_insert_own on public.journal_entries;
create policy journal_insert_own on public.journal_entries
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists journal_update_own on public.journal_entries;
create policy journal_update_own on public.journal_entries
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists journal_delete_own on public.journal_entries;
create policy journal_delete_own on public.journal_entries
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists sessions_select_own on public.sessions;
create policy sessions_select_own on public.sessions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists sessions_insert_own on public.sessions;
create policy sessions_insert_own on public.sessions
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists sessions_update_own on public.sessions;
create policy sessions_update_own on public.sessions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists sessions_delete_own on public.sessions;
create policy sessions_delete_own on public.sessions
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists companion_memory_select_own on public.companion_memory;
create policy companion_memory_select_own on public.companion_memory
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists companion_memory_insert_own on public.companion_memory;
create policy companion_memory_insert_own on public.companion_memory
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists companion_memory_update_own on public.companion_memory;
create policy companion_memory_update_own on public.companion_memory
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists companion_memory_delete_own on public.companion_memory;
create policy companion_memory_delete_own on public.companion_memory
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists affirmation_select_own on public.affirmation_completions;
create policy affirmation_select_own on public.affirmation_completions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists affirmation_insert_own on public.affirmation_completions;
create policy affirmation_insert_own on public.affirmation_completions
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists affirmation_update_own on public.affirmation_completions;
create policy affirmation_update_own on public.affirmation_completions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists affirmation_delete_own on public.affirmation_completions;
create policy affirmation_delete_own on public.affirmation_completions
  for delete to authenticated using (auth.uid() = user_id);

revoke all on table public.profiles, public.goals, public.journal_entries,
  public.sessions, public.companion_memory, public.affirmation_completions from anon;

grant select, insert, update, delete on table public.profiles, public.goals,
  public.journal_entries, public.sessions, public.companion_memory,
  public.affirmation_completions to authenticated;

revoke truncate, references, trigger on table public.profiles, public.goals,
  public.journal_entries, public.sessions, public.companion_memory,
  public.affirmation_completions from authenticated;

commit;
