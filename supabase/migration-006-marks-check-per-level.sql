-- CareerPath update 6: marks check only re-checks the exam level that changed.
-- Safe to run more than once. Replaces one function; no table or row is changed.
--
-- Why: update 5 checked both levels on every save. A few older records have a Matric total that does
-- not equal their Matric subjects, so saving a scanned Intermediate DMC for those students was refused.
-- Now, on UPDATE, a level whose subjects and total are unchanged is skipped. Every subject row is still
-- checked (no obtained > total, no negatives, no missing marks, no duplicates), and any level that is
-- inserted or changed must still add up.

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
  new_lv jsonb;
  old_lv jsonb;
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
    -- On an update, a level that did not change is not re-checked, so saving Intermediate marks is
    -- never blocked by an older Matric total (and the reverse). Changed levels are always checked.
    if tg_op = 'UPDATE' then
      select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) into new_lv
        from jsonb_array_elements(new.subjects) x where coalesce(x->>'level', 'matric') = lv;
      select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) into old_lv
        from jsonb_array_elements(coalesce(old.subjects, '[]'::jsonb)) x where coalesce(x->>'level', 'matric') = lv;
      if new_lv = old_lv and (case when lv = 'matric' then new.matric_obtained is not distinct from old.matric_obtained
                                    else new.inter_obtained is not distinct from old.inter_obtained end) then
        continue;
      end if;
    end if;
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

select 'update 6 (marks check per level) installed' as status;
