-- =====================================================================
-- CareerPath – update 4 (v3): student profile details, university search
-- data, skill roadmaps, skill progress, editable assessment questions,
-- saved recommendation snapshots and safer parent linking.
--
-- Run in Supabase → SQL Editor AFTER schema.sql, seed.sql, migration-002
-- and migration-003. Safe to run more than once. It only ADDS columns,
-- tables and policies; it does not delete or overwrite user data.
-- =====================================================================

-- ---------- 1. Student profile details (asked at registration) ----------
alter table public.profiles add column if not exists city            text;
alter table public.profiles add column if not exists education_level text
  check (education_level is null or education_level in ('matric','inter_part1','inter_complete','a_levels','other'));
alter table public.profiles add column if not exists institution     text;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r   text := coalesce(new.raw_user_meta_data->>'role', '');
  lvl text := nullif(new.raw_user_meta_data->>'education_level', '');
begin
  insert into public.profiles (id, email, full_name, role, onboarded, link_code, city, education_level, institution)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    case when r in ('student','parent') then r else 'student' end,   -- nobody can sign up as admin
    r in ('student','parent'),                                        -- Google users choose a role after login
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    nullif(left(new.raw_user_meta_data->>'city', 80), ''),
    case when lvl in ('matric','inter_part1','inter_complete','a_levels','other') then lvl end,
    nullif(left(new.raw_user_meta_data->>'institution', 120), '')
  );
  return new;
end $$;

-- ---------- 2. Safer parent linking ----------
-- a) failed attempts are limited (stops guessing codes)
create table if not exists public.link_attempts (
  id         bigint generated always as identity primary key,
  parent_id  uuid not null references public.profiles(id) on delete cascade,
  succeeded  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists link_attempts_parent_time on public.link_attempts (parent_id, created_at desc);
alter table public.link_attempts enable row level security;   -- no policies: only the functions below touch it
revoke all on public.link_attempts from anon, authenticated;

create or replace function public.link_child(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare s public.profiles; fails int;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'parent') then
    raise exception 'Only parent accounts can link a child';
  end if;
  select count(*) into fails from link_attempts
   where parent_id = auth.uid() and not succeeded and created_at > now() - interval '1 hour';
  if fails >= 5 then
    raise exception 'Too many wrong codes. Please wait an hour and try again.';
  end if;
  select * into s from profiles where link_code = upper(trim(p_code)) and role = 'student';
  if s.id is null then
    insert into link_attempts (parent_id, succeeded) values (auth.uid(), false);
    raise exception 'No student found with this code. Check the code and try again (% tries left).', 4 - fails;
  end if;
  insert into link_attempts (parent_id, succeeded) values (auth.uid(), true);
  insert into parent_links (parent_id, student_id) values (auth.uid(), s.id) on conflict do nothing;
  return json_build_object('id', s.id, 'full_name', s.full_name);
end $$;
grant execute on function public.link_child(text) to authenticated;

-- b) a student can replace their code (old code stops working immediately).
--    protect_profile() blocks normal code changes; regenerate_link_code() sets a
--    transaction-local flag so only this function can change it.
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      if old.onboarded or new.role not in ('student','parent') then
        raise exception 'You are not allowed to change your role';
      end if;
    end if;
    if old.onboarded then new.onboarded := true; end if;
    -- link_code may only change through regenerate_link_code() (8-char upper-case hex)
    if new.link_code is distinct from old.link_code
       and not (new.link_code ~ '^[0-9A-F]{8}$' and current_setting('careerpath.allow_code', true) = 'on') then
      new.link_code := old.link_code;
    end if;
    new.email := old.email;
  end if;
  return new;
end $$;

create or replace function public.regenerate_link_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'student') then
    raise exception 'Only students have a link code';
  end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  perform set_config('careerpath.allow_code', 'on', true);
  update profiles set link_code = c where id = auth.uid();
  perform set_config('careerpath.allow_code', 'off', true);
  return c;
end $$;
grant execute on function public.regenerate_link_code() to authenticated;

-- ---------- 3. Universities: public/private, aliases for search, data status ----------
alter table public.universities add column if not exists sector        text check (sector is null or sector in ('public','private'));
alter table public.universities add column if not exists aliases       text[] not null default '{}';
alter table public.universities add column if not exists data_status   text not null default 'sample'
  check (data_status in ('sample','verified'));
alter table public.universities add column if not exists last_verified date;
create index if not exists universities_city on public.universities (city);
create index if not exists universities_programs on public.universities using gin (programs);

-- Public / private (well-known status of each institution)
update public.universities set sector = 'public' where sector is null and short_name in (
  'NUST','UET Peshawar','COMSATS','KMC','UoP','IMSciences','UET Lahore','IBA','KEMU','AIMC','DUHS','AM College','RMU','NMU',
  'KGMC','Ayub MC','NED','MUET','UET Taxila','PIEAS','Air University','Bahria','ITU','PUCIT','QAU','IBA Sukkur','Hailey','PU');
update public.universities set sector = 'private' where sector is null and short_name in (
  'FAST-NUCES','FAST Islamabad','LUMS','GIKI','AKU','Shifa','PMC','Riphah','CUST','CECOS','SZABIST','Habib','Abasyn','LSE','IoBM','UCP');

-- Other names people type for the same university (search matches any of them)
update public.universities u set aliases = a.names from (values
  ('NUST',          array['National University of Sciences and Technology']),
  ('FAST-NUCES',    array['FAST','FAST NUCES','FAST-NU','NUCES','National University of Computer and Emerging Sciences','FAST Peshawar']),
  ('FAST Islamabad',array['FAST','FAST NUCES','FAST-NUCES','FAST-NU','NUCES','National University of Computer and Emerging Sciences']),
  ('UET Peshawar',  array['UET','University of Engineering and Technology Peshawar']),
  ('UET Lahore',    array['UET','University of Engineering and Technology Lahore']),
  ('UET Taxila',    array['UET','University of Engineering and Technology Taxila']),
  ('COMSATS',       array['CUI','CIIT','COMSATS Institute of Information Technology']),
  ('UoP',           array['Peshawar University','UOP','University of Peshawar']),
  ('IMSciences',    array['IM Sciences','IMS','Institute of Management Sciences Peshawar']),
  ('LUMS',          array['Lahore University of Management Sciences']),
  ('GIKI',          array['GIK','GIK Institute','Ghulam Ishaq Khan Institute of Engineering Sciences and Technology']),
  ('IBA',           array['IBA Karachi','Institute of Business Administration Karachi']),
  ('KEMU',          array['King Edward','King Edward Medical College']),
  ('AIMC',          array['Allama Iqbal Medical College Lahore']),
  ('DUHS',          array['Dow','Dow Medical College','DMC']),
  ('AM College',    array['AMC','Army Medical College','NUMS','National University of Medical Sciences']),
  ('RMU',           array['RMC','Rawalpindi Medical College']),
  ('NMU',           array['Nishtar','Nishtar Medical College']),
  ('AKU',           array['Aga Khan','Aga Khan Medical College']),
  ('KGMC',          array['Khyber Girls']),
  ('KMC',           array['Khyber Medical College Peshawar','KMU']),
  ('Ayub MC',       array['AMC Abbottabad','Ayub Medical College Abbottabad']),
  ('Shifa',         array['STMU','Shifa Tameer-e-Millat University']),
  ('PMC',           array['Peshawar Medical College']),
  ('Riphah',        array['RIU','Riphah University']),
  ('NED',           array['NEDUET','NED University']),
  ('MUET',          array['Mehran','Mehran University']),
  ('PIEAS',         array['Pakistan Institute of Engineering and Applied Sciences']),
  ('Air University',array['AU','Air Uni']),
  ('Bahria',        array['BU','Bahria Uni']),
  ('CUST',          array['Capital University']),
  ('CECOS',         array['CECOS University']),
  ('ITU',           array['Information Technology University Lahore']),
  ('PUCIT',         array['FCIT','Punjab University College of IT']),
  ('SZABIST',       array['Szabist University']),
  ('Habib',         array['HU','Habib Uni']),
  ('Abasyn',        array['Abasyn Uni']),
  ('QAU',           array['Quaid-e-Azam University','Quaid i Azam University']),
  ('IBA Sukkur',    array['IBA-SU','Sukkur IBA']),
  ('LSE',           array['Lahore School']),
  ('IoBM',          array['IOBM','Institute of Business Management Karachi']),
  ('UCP',           array['University of Central Punjab Lahore']),
  ('Hailey',        array['Hailey College','HCC','Hailey College of Commerce']),
  ('PU',            array['Punjab University','University of the Punjab Lahore'])
) as a(short, names)
where u.short_name = a.short and u.aliases = '{}';

-- ---------- 4. Careers: learning roadmap per career (skill gap analysis) ----------
-- roadmap = [{ "skill": "...", "topics": ["..."], "resources": [{"title": "...", "url": "https://..."}] }]
alter table public.careers add column if not exists roadmap jsonb not null default '[]'::jsonb;

update public.careers c set roadmap = r.roadmap::jsonb from (values
('computer-science', '[
 {"skill":"Programming","topics":["Variables, loops and functions","Python basics","Writing small programs"],"resources":[{"title":"CS50x – Harvard (free)","url":"https://cs50.harvard.edu/x/"},{"title":"freeCodeCamp – Python","url":"https://www.freecodecamp.org/learn/scientific-computing-with-python/"}]},
 {"skill":"Problem solving","topics":["Breaking problems into steps","Pseudocode and flowcharts","Practice puzzles"],"resources":[{"title":"Khan Academy – Algorithms","url":"https://www.khanacademy.org/computing/computer-science/algorithms"}]},
 {"skill":"Mathematics","topics":["Functions and graphs","Basic statistics","Discrete maths: sets and logic"],"resources":[{"title":"Khan Academy – Math","url":"https://www.khanacademy.org/math"}]},
 {"skill":"Logical thinking","topics":["Boolean logic","Truth tables","Debugging your own code"],"resources":[{"title":"Khan Academy – Computer science","url":"https://www.khanacademy.org/computing/computer-science"}]}
]'),
('software-engineering', '[
 {"skill":"Programming","topics":["One language in depth (Python or JavaScript)","Functions and objects","Reading other people''s code"],"resources":[{"title":"CS50x – Harvard (free)","url":"https://cs50.harvard.edu/x/"},{"title":"freeCodeCamp – JavaScript","url":"https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/"}]},
 {"skill":"Teamwork","topics":["Working in a group project","Git and GitHub basics","Giving and receiving feedback"],"resources":[{"title":"GitHub Skills (free)","url":"https://skills.github.com/"}]},
 {"skill":"Software design","topics":["Planning before coding","Simple diagrams","Breaking an app into parts"],"resources":[{"title":"MIT OpenCourseWare – Software Construction","url":"https://ocw.mit.edu/courses/6-005-software-construction-spring-2016/"}]},
 {"skill":"Testing","topics":["Why software breaks","Writing simple tests","Finding and fixing bugs"],"resources":[{"title":"freeCodeCamp – Quality Assurance","url":"https://www.freecodecamp.org/learn/quality-assurance/"}]}
]'),
('artificial-intelligence', '[
 {"skill":"Programming","topics":["Python basics","Lists and dictionaries","Using libraries"],"resources":[{"title":"freeCodeCamp – Python","url":"https://www.freecodecamp.org/learn/scientific-computing-with-python/"}]},
 {"skill":"Statistics","topics":["Mean, median and spread","Probability","Reading charts"],"resources":[{"title":"Khan Academy – Statistics and probability","url":"https://www.khanacademy.org/math/statistics-probability"}]},
 {"skill":"Mathematics","topics":["Algebra and functions","Matrices (introduction)","Basic calculus ideas"],"resources":[{"title":"Khan Academy – Linear algebra","url":"https://www.khanacademy.org/math/linear-algebra"}]},
 {"skill":"Data analysis","topics":["Spreadsheets","Cleaning data","Finding patterns"],"resources":[{"title":"Kaggle Learn (free)","url":"https://www.kaggle.com/learn"},{"title":"Elements of AI (free)","url":"https://www.elementsofai.com/"}]}
]'),
('electrical-engineering', '[
 {"skill":"Circuit design","topics":["Voltage, current and resistance","Series and parallel circuits","Ohm''s law problems"],"resources":[{"title":"Khan Academy – Electrical engineering","url":"https://www.khanacademy.org/science/electrical-engineering"}]},
 {"skill":"Mathematics","topics":["Algebra and trigonometry","Graphs","Introduction to calculus"],"resources":[{"title":"Khan Academy – Math","url":"https://www.khanacademy.org/math"}]},
 {"skill":"Physics","topics":["Electricity and magnetism","Waves","Energy and power"],"resources":[{"title":"Khan Academy – Physics","url":"https://www.khanacademy.org/science/physics"}]},
 {"skill":"Practical work","topics":["Safe use of tools","Simple circuit kits","Recording lab results"],"resources":[{"title":"MIT OpenCourseWare – Circuits and Electronics","url":"https://ocw.mit.edu/courses/6-002-circuits-and-electronics-spring-2007/"}]}
]'),
('mechanical-engineering', '[
 {"skill":"Mathematics","topics":["Algebra and trigonometry","Vectors","Introduction to calculus"],"resources":[{"title":"Khan Academy – Math","url":"https://www.khanacademy.org/math"}]},
 {"skill":"Physics","topics":["Forces and motion","Work, energy and power","Heat and thermodynamics basics"],"resources":[{"title":"Khan Academy – Physics","url":"https://www.khanacademy.org/science/physics"}]},
 {"skill":"Technical drawing","topics":["Reading engineering drawings","Basic 3D views","Free CAD software"],"resources":[{"title":"MIT OpenCourseWare – Mechanical Engineering","url":"https://ocw.mit.edu/search/?d=Mechanical%20Engineering"}]},
 {"skill":"Practical work","topics":["How machines work","Simple models and repairs","Workshop safety"],"resources":[{"title":"Khan Academy – Physics","url":"https://www.khanacademy.org/science/physics"}]}
]'),
('medicine', '[
 {"skill":"Biology","topics":["Cells and tissues","Human body systems","Genetics basics"],"resources":[{"title":"Khan Academy – Biology","url":"https://www.khanacademy.org/science/biology"}]},
 {"skill":"Chemistry","topics":["Organic chemistry basics","Chemical reactions","Biochemistry introduction"],"resources":[{"title":"Khan Academy – Chemistry","url":"https://www.khanacademy.org/science/chemistry"}]},
 {"skill":"MDCAT preparation","topics":["Past papers","Timed practice","Weak-topic revision"],"resources":[{"title":"PMDC – official MDCAT information","url":"https://pmdc.pk/"}]},
 {"skill":"Communication","topics":["Listening carefully","Explaining simply","Empathy and patience"],"resources":[{"title":"Khan Academy – Health and medicine","url":"https://www.khanacademy.org/science/health-and-medicine"}]}
]'),
('pharmacy', '[
 {"skill":"Chemistry","topics":["Organic chemistry","Acids, bases and solutions","Lab safety"],"resources":[{"title":"Khan Academy – Organic chemistry","url":"https://www.khanacademy.org/science/organic-chemistry"}]},
 {"skill":"Biology","topics":["Human body systems","How medicines act on the body","Microorganisms"],"resources":[{"title":"Khan Academy – Biology","url":"https://www.khanacademy.org/science/biology"}]},
 {"skill":"Attention to detail","topics":["Accurate measurement","Checking your work","Following procedures"],"resources":[{"title":"Khan Academy – Chemistry","url":"https://www.khanacademy.org/science/chemistry"}]},
 {"skill":"Communication","topics":["Explaining instructions to patients","Writing clearly","Teamwork in a pharmacy"],"resources":[{"title":"Khan Academy – Health and medicine","url":"https://www.khanacademy.org/science/health-and-medicine"}]}
]'),
('business-administration', '[
 {"skill":"Communication","topics":["Presentations","Professional emails","Group discussions"],"resources":[{"title":"Coursera – free audit courses on communication","url":"https://www.coursera.org/browse/business"}]},
 {"skill":"Leadership","topics":["Leading a small team","Planning an event","Making decisions"],"resources":[{"title":"Khan Academy – Entrepreneurship","url":"https://www.khanacademy.org/college-careers-more/entrepreneurship2"}]},
 {"skill":"Economics basics","topics":["Supply and demand","Markets and prices","Reading business news"],"resources":[{"title":"Khan Academy – Economics","url":"https://www.khanacademy.org/economics-finance-domain"}]},
 {"skill":"Spreadsheets","topics":["Tables and formulas","Simple budgets","Charts"],"resources":[{"title":"GCFGlobal – Excel (free)","url":"https://edu.gcfglobal.org/en/excel/"}]}
]'),
('accounting-finance', '[
 {"skill":"Mathematics","topics":["Percentages and ratios","Interest calculations","Basic statistics"],"resources":[{"title":"Khan Academy – Math","url":"https://www.khanacademy.org/math"}]},
 {"skill":"Accounting basics","topics":["Debit and credit","Ledgers and trial balance","Financial statements"],"resources":[{"title":"Khan Academy – Accounting and financial statements","url":"https://www.khanacademy.org/economics-finance-domain/core-finance/accounting-and-financial-stateme"}]},
 {"skill":"Spreadsheets","topics":["Formulas","Budget sheets","Charts"],"resources":[{"title":"GCFGlobal – Excel (free)","url":"https://edu.gcfglobal.org/en/excel/"}]},
 {"skill":"Attention to detail","topics":["Checking figures","Organised records","Deadlines"],"resources":[{"title":"Khan Academy – Personal finance","url":"https://www.khanacademy.org/college-careers-more/personal-finance"}]}
]')
) as r(slug, roadmap)
where c.slug = r.slug and c.roadmap = '[]'::jsonb;

-- ---------- 5. Skill progress (student updates; parent & admin can read) ----------
create table if not exists public.skill_progress (
  student_id  uuid not null references public.profiles(id) on delete cascade,
  career_slug text not null references public.careers(slug) on delete cascade on update cascade,
  skill       text not null,
  status      text not null default 'not_started' check (status in ('not_started','in_progress','completed')),
  updated_at  timestamptz not null default now(),
  primary key (student_id, career_slug, skill)
);
grant select, insert, update, delete on public.skill_progress to authenticated;
alter table public.skill_progress enable row level security;
drop policy if exists "skills read" on public.skill_progress;
create policy "skills read" on public.skill_progress for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "skills write" on public.skill_progress;
create policy "skills write" on public.skill_progress for insert to authenticated with check (student_id = auth.uid());
drop policy if exists "skills update" on public.skill_progress;
create policy "skills update" on public.skill_progress for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
drop policy if exists "skills delete" on public.skill_progress;
create policy "skills delete" on public.skill_progress for delete to authenticated using (student_id = auth.uid());

-- ---------- 6. Assessment questions (admin can edit; app falls back to built-in list) ----------
-- Option tags must be a field (tech / engineering / medical / business) or a career slug.
create table if not exists public.assessment_questions (
  id        text primary key,
  position  int  not null,
  category  text not null default 'interest',
  text      text not null,
  options   jsonb not null,            -- [["tech","Solving maths and logic problems"], ...]
  active    boolean not null default true,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.assessment_questions to authenticated;
alter table public.assessment_questions enable row level security;
drop policy if exists "questions read" on public.assessment_questions;
create policy "questions read" on public.assessment_questions for select to authenticated using (true);
drop policy if exists "questions admin" on public.assessment_questions;
create policy "questions admin" on public.assessment_questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

insert into public.assessment_questions (id, position, category, text, options) values
('q1', 1,'interest','Which activity do you enjoy the most?','[["tech","Solving maths and logic problems"],["engineering","Designing or building machines"],["medical","Learning how the human body works"],["business","Managing money and people"]]'),
('q2', 2,'subject','Which subject do you like best?','[["tech","Computer Science"],["engineering","Physics"],["medical","Biology"],["business","Economics or Accounting"]]'),
('q3', 3,'interest','In your free time you would rather…','[["tech","Build an app, website or game"],["engineering","Fix or assemble gadgets"],["medical","Volunteer to help sick or injured people"],["business","Sell something or plan an event"]]'),
('q4', 4,'ambition','Which job sounds the most exciting?','[["tech","Software developer"],["engineering","Electrical or mechanical engineer"],["medical","Doctor or pharmacist"],["business","Business manager or entrepreneur"]]'),
('q5', 5,'problem_solving','What kind of problem do you like to solve?','[["tech","Puzzles and coding challenges"],["engineering","How machines and circuits work"],["medical","Health problems"],["business","How to grow a business"]]'),
('q6', 6,'environment','Where would you like to work?','[["tech","A tech company or from home"],["engineering","A factory, power plant or site"],["medical","A hospital or clinic"],["business","An office or my own business"]]'),
('q7', 7,'skills','Which skill is your strongest?','[["tech","Logical thinking"],["engineering","Practical, hands-on work"],["medical","Caring and patience"],["business","Communication and convincing people"]]'),
('q8', 8,'interest','Which video would you watch first?','[["tech","New AI tools explained"],["engineering","How a car engine works"],["medical","A medical breakthrough"],["business","How a startup became successful"]]'),
('q9', 9,'personality','In a group project you usually…','[["tech","Make the website or presentation"],["engineering","Build the model"],["medical","Look after team members and research facts"],["business","Lead the team and divide the work"]]'),
('q10',10,'ambition','What matters most to you in a future job?','[["tech","Working with new technology"],["engineering","Building real things"],["medical","Helping people"],["business","Earning well and growing wealth"]]'),
('q11',11,'specialisation','Which of these would you enjoy the most as a job?','[["medicine","Treating patients as a doctor"],["pharmacy","Making and testing medicines"],["software-engineering","Building apps and websites"],["electrical-engineering","Designing electric circuits and power systems"]]'),
('q12',12,'specialisation','Which task sounds the most interesting?','[["artificial-intelligence","Teaching computers to think (AI)"],["computer-science","Solving coding and algorithm puzzles"],["mechanical-engineering","Designing engines and machines"],["business-administration","Running and growing a company"]]'),
('q13',13,'specialisation','Where would you rather spend your working day?','[["medicine","In a hospital with patients"],["pharmacy","In a lab or pharmacy with medicines"],["accounting-finance","Working with money, accounts and investments"],["software-engineering","In a software team building products"]]')
on conflict (id) do nothing;

-- ---------- 7. Saved recommendation snapshot (latest result per student) ----------
create table if not exists public.career_recommendations (
  student_id  uuid primary key references public.profiles(id) on delete cascade,
  results     jsonb not null default '[]'::jsonb,   -- [{ "slug", "name", "match", "level" }] top careers
  best_field  text,
  computed_at timestamptz not null default now()
);
grant select, insert, update on public.career_recommendations to authenticated;
alter table public.career_recommendations enable row level security;
drop policy if exists "recs read" on public.career_recommendations;
create policy "recs read" on public.career_recommendations for select to authenticated
  using (student_id = auth.uid() or public.is_parent_of(student_id) or public.is_admin());
drop policy if exists "recs write" on public.career_recommendations;
create policy "recs write" on public.career_recommendations for insert to authenticated with check (student_id = auth.uid());
drop policy if exists "recs update" on public.career_recommendations;
create policy "recs update" on public.career_recommendations for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());

-- ---------- 8. Helpful indexes ----------
create index if not exists parent_links_student on public.parent_links (student_id);
create index if not exists test_results_student on public.test_results (student_id, created_at desc);
create index if not exists mock_attempts_student on public.mock_attempts (student_id, created_at desc);

select 'update 4 (v3) installed' as status;
