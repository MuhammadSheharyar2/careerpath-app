-- Update 8: CV builder blocks (personal details, summary, education entries, experience, projects, languages,
-- certifications) stored in one jsonb column on the existing cv_profiles table. Additive only; existing rows keep their data.
alter table public.cv_profiles add column if not exists details jsonb not null default '{}'::jsonb;
select 'update 8 (cv details) installed' as result;
