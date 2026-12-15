-- =====================================================================
-- CareerPath – update 5: marks integrity
-- Run in Supabase → SQL Editor AFTER migration-004-v3.sql. Safe to run more than once.
-- Adds nothing destructive: no rows are deleted or changed.
--
-- 1. A trigger checks every subject in academic_records.subjects on insert/update:
--      obtained >= 0, total > 0, obtained <= total, no duplicate subject per level.
--    (Existing rows are not touched; they were checked before this was written: 0 invalid rows.)
-- 2. The level totals must equal the sum of that level's subjects when subjects are given.
-- 3. A dmc_details column keeps the exam details the student confirmed after scanning
--    (board, year, roll number, printed total/percentage) – verified data only.
-- =====================================================================

alter table public.academic_records
  add column if not exists dmc_details jsonb not null default '{}'::jsonb;

create or replace function public.check_academic_marks()
returns trigger language plpgsql as $$
declare
  s jsonb;
  o numeric;
  t numeric;
  seen text[] := '{}';
  k text;
  lv text;
  sum_o numeric;
  sum_t numeric;
begin
  if jsonb_typeof(new.subjects) <> 'array' then
    raise exception 'subjects must be a list' using errcode = 'check_violation';
  end if;
  for s in select * from jsonb_array_elements(new.subjects) loop
    if coalesce(trim(s->>'name'), '') = '' then
      raise exception 'A subject has no name' using errcode = 'check_violation';
    end if;
    begin
      o := (s->>'obtained')::numeric;
      t := (s->>'total')::numeric;
    exception when others then
      raise exception 'Marks for % must be numbers', s->>'name' using errcode = 'check_violation';
    end;
    if o is null or t is null then
      raise exception 'Marks for % are missing', s->>'name' using errcode = 'check_violation';
    end if;
    if t <= 0 then
      raise exception 'Total marks for % must be more than 0', s->>'name' using errcode = 'check_violation';
    end if;
    if o < 0 then
      raise exception 'Obtained marks for % cannot be negative', s->>'name' using errcode = 'check_violation';
    end if;
    if o > t then
      raise exception 'Obtained marks for % (%) are more than its total marks (%)', s->>'name', o, t using errcode = 'check_violation';
    end if;
    k := coalesce(s->>'level', 'matric') || '|' || lower(regexp_replace(s->>'name', '[^a-zA-Z0-9]+', ' ', 'g'));
    if k = any(seen) then
      raise exception '% is listed twice', s->>'name' using errcode = 'check_violation';
    end if;
    seen := seen || k;
  end loop;

  -- level totals must match their subjects (when that level has subjects)
  foreach lv in array array['matric', 'inter'] loop
    select sum((x->>'obtained')::numeric), sum((x->>'total')::numeric) into sum_o, sum_t
    from jsonb_array_elements(new.subjects) x where coalesce(x->>'level', 'matric') = lv;
    if sum_o is not null then
      if lv = 'matric' and new.matric_obtained is not null and new.matric_obtained <> sum_o then
        raise exception 'Matric total (%) does not match its subjects (%)', new.matric_obtained, sum_o using errcode = 'check_violation';
      end if;
      if lv = 'inter' and new.inter_obtained is not null and new.inter_obtained <> sum_o then
        raise exception 'Intermediate total (%) does not match its subjects (%)', new.inter_obtained, sum_o using errcode = 'check_violation';
      end if;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists academic_marks_check on public.academic_records;
create trigger academic_marks_check
  before insert or update on public.academic_records
  for each row execute function public.check_academic_marks();

select 'update 5 (marks integrity) installed' as status;
