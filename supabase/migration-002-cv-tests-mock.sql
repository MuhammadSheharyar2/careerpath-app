-- =====================================================================
-- CareerPath – update 2: CV profile, old test results, mock test attempts
-- Run in Supabase → SQL Editor (after schema.sql). Safe to run more than once.
-- =====================================================================

create table if not exists public.cv_profiles (
  student_id    uuid primary key references public.profiles(id) on delete cascade,
  education     text,
  skills        text[] not null default '{}',
  interests     text[] not null default '{}',
  achievements  text[] not null default '{}',
  field_signals jsonb not null default '{}'::jsonb,   -- {"tech":0-10,"engineering":0-10,"medical":0-10,"business":0-10}
  source        text not null default 'manual' check (source in ('ai','ocr','manual')),
  updated_at    timestamptz not null default now()
);

create table if not exists public.test_results (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  test_name  text not null,
  test_date  text,
  obtained   numeric not null check (obtained >= 0),
  total      numeric not null check (total > 0),
  source     text not null default 'manual' check (source in ('ai','ocr','manual')),
  created_at timestamptz not null default now(),
  constraint test_valid check (obtained <= total)
);

create table if not exists public.mock_attempts (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.profiles(id) on delete cascade,
  field        text not null check (field in ('tech','engineering','medical','business')),
  score        int not null,
  total        int not null,
  duration_sec int,
  answers      jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now()
);

grant select, insert, update, delete on public.cv_profiles, public.test_results, public.mock_attempts to authenticated;

alter table public.cv_profiles   enable row level security;
alter table public.test_results  enable row level security;
alter table public.mock_attempts enable row level security;

-- student writes their own; linked parent and admin can read
drop policy if exists "cv read" on public.cv_profiles;
create policy "cv read" on public.cv_profiles for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "cv write" on public.cv_profiles;
create policy "cv write" on public.cv_profiles for insert to authenticated with check (student_id = auth.uid());
drop policy if exists "cv update" on public.cv_profiles;
create policy "cv update" on public.cv_profiles for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

drop policy if exists "tests read" on public.test_results;
create policy "tests read" on public.test_results for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "tests write" on public.test_results;
create policy "tests write" on public.test_results for insert to authenticated with check (student_id = auth.uid());
drop policy if exists "tests delete" on public.test_results;
create policy "tests delete" on public.test_results for delete to authenticated using (student_id = auth.uid());

drop policy if exists "mock read" on public.mock_attempts;
create policy "mock read" on public.mock_attempts for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "mock write" on public.mock_attempts;
create policy "mock write" on public.mock_attempts for insert to authenticated with check (student_id = auth.uid());

select 'update 2 installed' as status;
