-- Update 7: only a linked PARENT can fill or edit the parent questionnaire.
-- Students keep read access to their own row (their recommendations use it) but can no longer insert or update it,
-- even with direct API calls. Existing rows are kept unchanged. Safe to run more than once.

create or replace function public.is_linked_parent_of(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'parent')
     and public.is_parent_of(p_student);
$$;
grant execute on function public.is_linked_parent_of(uuid) to authenticated;

drop policy if exists "parent resp write" on public.parent_responses;
create policy "parent resp write" on public.parent_responses for insert to authenticated
  with check (public.is_linked_parent_of(student_id) and filled_by = auth.uid());

drop policy if exists "parent resp update" on public.parent_responses;
create policy "parent resp update" on public.parent_responses for update to authenticated
  using (public.is_linked_parent_of(student_id))
  with check (public.is_linked_parent_of(student_id) and filled_by = auth.uid());

-- no delete policy: nobody but the database owner can delete questionnaire rows (unchanged)

select 'update 7 (parent questionnaire: parents only) installed' as result;
