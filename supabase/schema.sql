-- =====================================================================
-- CareerPath – database schema (run this FIRST in Supabase → SQL Editor)
-- Creates tables, security rules (RLS), roles and helper functions.
-- Safe to run more than once.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- PROFILES (one row per user, created automatically) ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'student' check (role in ('student','parent','admin')),
  onboarded   boolean not null default false,          -- false until the user has chosen a role
  link_code   text unique,                              -- students share this code with a parent
  created_at  timestamptz not null default now()
);

create table if not exists public.parent_links (
  parent_id  uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id)
);

-- ---------- helper functions used by the security rules ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_parent_of(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from parent_links where parent_id = auth.uid() and student_id = p_student);
$$;

create or replace function public.is_child_of(p_parent uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from parent_links where student_id = auth.uid() and parent_id = p_parent);
$$;

-- ---------- create a profile whenever someone signs up (email or Google) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r text := coalesce(new.raw_user_meta_data->>'role', '');
begin
  insert into public.profiles (id, email, full_name, role, onboarded, link_code)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    case when r in ('student','parent') then r else 'student' end,   -- nobody can sign up as admin
    r in ('student','parent'),                                        -- Google users choose a role after login
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- stop normal users from making themselves admin ----------
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null when you run SQL yourself in the dashboard -> allowed
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      if old.onboarded or new.role not in ('student','parent') then
        raise exception 'You are not allowed to change your role';
      end if;
    end if;
    if old.onboarded then new.onboarded := true; end if;
    new.link_code := old.link_code;
    new.email := old.email;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- ---------- parent links a child using the child's code ----------
create or replace function public.link_child(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare s public.profiles;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'parent') then
    raise exception 'Only parent accounts can link a child';
  end if;
  select * into s from profiles where link_code = upper(trim(p_code)) and role = 'student';
  if s.id is null then
    raise exception 'No student found with this code';
  end if;
  insert into parent_links (parent_id, student_id) values (auth.uid(), s.id) on conflict do nothing;
  return json_build_object('id', s.id, 'full_name', s.full_name);
end $$;
grant execute on function public.link_child(text) to authenticated;

-- ---------- STUDENT DATA ----------
create table if not exists public.academic_records (
  student_id      uuid primary key references public.profiles(id) on delete cascade,
  matric_obtained int check (matric_obtained >= 0),
  matric_total    int check (matric_total > 0),
  inter_obtained  int check (inter_obtained >= 0),
  inter_total     int check (inter_total > 0),
  subjects        jsonb not null default '[]'::jsonb,   -- [{ "name": "Mathematics", "obtained": 85, "total": 100 }]
  updated_at      timestamptz not null default now(),
  constraint matric_valid check (matric_obtained is null or matric_total is null or matric_obtained <= matric_total),
  constraint inter_valid  check (inter_obtained  is null or inter_total  is null or inter_obtained  <= inter_total)
);

create table if not exists public.assessments (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  answers    jsonb not null default '{}'::jsonb,        -- { "q1": "tech", "q2": "medical", ... }
  completed  boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.parent_responses (
  student_id       uuid primary key references public.profiles(id) on delete cascade,
  filled_by        uuid references public.profiles(id) on delete set null,
  preferred_fields text[] not null default '{}',        -- tech / engineering / medical / business
  monthly_budget   text,
  preferred_city   text,
  hostel_needed    boolean,
  max_fee          int,
  notes            text,
  updated_at       timestamptz not null default now()
);

-- ---------- CATALOG (careers + universities, managed by admin) ----------
create table if not exists public.careers (
  slug           text primary key,
  name           text not null,
  field          text not null check (field in ('tech','engineering','medical','business')),
  key_subjects   text[] not null default '{}',
  program        text not null,                         -- must match the names in universities.programs
  description    text,
  skills         text[] not null default '{}',
  education_path text,
  opportunities  text[] not null default '{}',
  advantages     text,
  challenges     text,
  future_scope   text
);

create table if not exists public.universities (
  id           uuid primary key default gen_random_uuid(),
  short_name   text not null,
  name         text not null,
  city         text not null,
  fee_per_year int,
  min_merit    numeric,
  programs     text[] not null default '{}',
  requirements text[] not null default '{}',
  hostel       boolean not null default false,
  website      text,
  created_at   timestamptz not null default now()
);

create table if not exists public.saved_universities (
  student_id    uuid not null references public.profiles(id) on delete cascade,
  university_id uuid not null references public.universities(id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (student_id, university_id)
);

-- ---------- let signed-in users reach the tables (RLS below decides which rows) ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_admin(), public.is_parent_of(uuid), public.is_child_of(uuid) to authenticated;

-- =====================================================================
-- ROW LEVEL SECURITY: who can read / write what
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.parent_links       enable row level security;
alter table public.academic_records   enable row level security;
alter table public.assessments        enable row level security;
alter table public.parent_responses   enable row level security;
alter table public.careers            enable row level security;
alter table public.universities       enable row level security;
alter table public.saved_universities enable row level security;

-- profiles
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.is_parent_of(id) or public.is_child_of(id));
drop policy if exists "profiles update" on public.profiles;
create policy "profiles update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists "profiles delete" on public.profiles;
create policy "profiles delete" on public.profiles for delete to authenticated using (public.is_admin());

-- parent links (created only through link_child())
drop policy if exists "links read" on public.parent_links;
create policy "links read" on public.parent_links for select to authenticated
  using (parent_id = auth.uid() or student_id = auth.uid() or public.is_admin());
drop policy if exists "links delete" on public.parent_links;
create policy "links delete" on public.parent_links for delete to authenticated
  using (parent_id = auth.uid() or student_id = auth.uid() or public.is_admin());

-- academic records + assessments: student writes, linked parent & admin read
drop policy if exists "academic read" on public.academic_records;
create policy "academic read" on public.academic_records for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "academic write" on public.academic_records;
create policy "academic write" on public.academic_records for insert to authenticated with check (student_id = auth.uid());
drop policy if exists "academic update" on public.academic_records;
create policy "academic update" on public.academic_records for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

drop policy if exists "assessment read" on public.assessments;
create policy "assessment read" on public.assessments for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "assessment write" on public.assessments;
create policy "assessment write" on public.assessments for insert to authenticated with check (student_id = auth.uid());
drop policy if exists "assessment update" on public.assessments;
create policy "assessment update" on public.assessments for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

-- parent questionnaire: the student OR a linked parent can fill it
drop policy if exists "parent resp read" on public.parent_responses;
create policy "parent resp read" on public.parent_responses for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "parent resp write" on public.parent_responses;
create policy "parent resp write" on public.parent_responses for insert to authenticated
  with check (student_id = auth.uid() or public.is_parent_of(student_id));
drop policy if exists "parent resp update" on public.parent_responses;
create policy "parent resp update" on public.parent_responses for update to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id))
  with check (student_id = auth.uid() or public.is_parent_of(student_id));

-- catalog: everyone signed in can read, only admin can change
drop policy if exists "careers read" on public.careers;
create policy "careers read" on public.careers for select to authenticated using (true);
drop policy if exists "careers admin" on public.careers;
create policy "careers admin" on public.careers for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "unis read" on public.universities;
create policy "unis read" on public.universities for select to authenticated using (true);
drop policy if exists "unis admin" on public.universities;
create policy "unis admin" on public.universities for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- saved universities: own list only
drop policy if exists "saved own" on public.saved_universities;
create policy "saved own" on public.saved_universities for all to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
drop policy if exists "saved admin read" on public.saved_universities;
create policy "saved admin read" on public.saved_universities for select to authenticated using (public.is_admin());
