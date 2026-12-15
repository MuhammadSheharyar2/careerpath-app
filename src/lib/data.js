// All database reads / writes in one place.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { QUESTIONS } from './recommend';

const run = async (query) => {
  const { data, error } = await query;
  if (error) throw error;
  return data;
};

// ---------- catalog (cached) ----------
let careersCache = null;
let unisCache = null;

export async function getCareers() {
  if (!careersCache) careersCache = await run(supabase.from('careers').select('*').order('name'));
  return careersCache;
}
export async function getUniversities(force = false) {
  if (force || !unisCache) unisCache = await run(supabase.from('universities').select('*').order('short_name'));
  return unisCache;
}
export const clearCatalogCache = () => { careersCache = null; unisCache = null; questionsCache = null; };

// ---------- student data ----------
export const getAcademic = (id) => run(supabase.from('academic_records').select('*').eq('student_id', id).maybeSingle());
export const saveAcademic = (id, values) =>
  run(supabase.from('academic_records').upsert({ ...values, student_id: id, updated_at: new Date().toISOString() }));

export const getAssessment = (id) => run(supabase.from('assessments').select('*').eq('student_id', id).maybeSingle());
export const saveAssessment = (id, answers, completed) =>
  run(supabase.from('assessments').upsert({ student_id: id, answers, completed, updated_at: new Date().toISOString() }));

export const getParentResponse = (id) =>
  run(supabase.from('parent_responses').select('*').eq('student_id', id).maybeSingle());
export const saveParentResponse = (id, filledBy, values) =>
  run(supabase.from('parent_responses').upsert({
    ...values, student_id: id, filled_by: filledBy, updated_at: new Date().toISOString(),
  }));

// ---------- CV, old test results, mock tests ----------
export const getCv = (id) => run(supabase.from('cv_profiles').select('*').eq('student_id', id).maybeSingle());
export const saveCv = (id, values) =>
  run(supabase.from('cv_profiles').upsert({ ...values, student_id: id, updated_at: new Date().toISOString() }));
export const getTests = (id) =>
  run(supabase.from('test_results').select('*').eq('student_id', id).order('created_at', { ascending: false }));
export const addTests = (id, list) => run(supabase.from('test_results').insert(list.map((t) => ({ ...t, student_id: id }))));
export const deleteTest = (testId) => run(supabase.from('test_results').delete().eq('id', testId));
export const getMockAttempts = (id) =>
  run(supabase.from('mock_attempts').select('id, field, score, total, duration_sec, created_at')
    .eq('student_id', id).order('created_at', { ascending: false }).limit(20));
export const saveMockAttempt = (id, attempt) => run(supabase.from('mock_attempts').insert({ ...attempt, student_id: id }));

export async function getStudentBundle(id) {
  const [academic, assessment, parent, careers, cv, universities, questions] = await Promise.all([
    getAcademic(id), getAssessment(id), getParentResponse(id), getCareers(),
    getCv(id).catch(() => null), // CV is optional
    getUniversities(),
    getQuestions(),
  ]);
  return { academic, assessment, parent, careers, cv, universities, questions };
}

// ---------- assessment questions (from the database, built-in list as fallback) ----------
let questionsCache = null;
export async function getQuestions(force = false) {
  if (questionsCache && !force) return questionsCache;
  try {
    const rows = await run(supabase.from('assessment_questions').select('*').order('position'));
    questionsCache = rows?.length
      ? rows.filter((r) => r.active).map((r) => ({ id: r.id, text: r.text, options: r.options, category: r.category, spec: r.category === 'specialisation' }))
      : QUESTIONS;
  } catch {
    questionsCache = QUESTIONS; // table not installed yet (migration-004) -> built-in questions
  }
  return questionsCache;
}
export const adminListQuestions = () => run(supabase.from('assessment_questions').select('*').order('position'));
export const adminSaveQuestion = (q) => {
  questionsCache = null;
  return run(supabase.from('assessment_questions').upsert({ ...q, updated_at: new Date().toISOString() }));
};
export const adminDeleteQuestion = (id) => { questionsCache = null; return run(supabase.from('assessment_questions').delete().eq('id', id)); };

// ---------- skill progress ----------
export const getSkillProgress = (id) => run(supabase.from('skill_progress').select('*').eq('student_id', id)).catch(() => []);
export const setSkillStatus = (id, careerSlug, skill, status) =>
  run(supabase.from('skill_progress').upsert({ student_id: id, career_slug: careerSlug, skill, status, updated_at: new Date().toISOString() }));

// ---------- saved recommendation snapshot (shown on dashboards) ----------
export const saveRecSnapshot = (id, recs, bestFieldKey) =>
  supabase.from('career_recommendations').upsert({
    student_id: id,
    results: recs.slice(0, 5).map((r) => ({ slug: r.slug, name: r.name, match: r.match, level: r.level })),
    best_field: bestFieldKey || null,
    computed_at: new Date().toISOString(),
  }).then(() => null, () => null); // best effort: never block the page

export const regenerateLinkCode = () => run(supabase.rpc('regenerate_link_code'));

// ---------- saved universities ----------
export async function getSavedIds(id) {
  const rows = await run(supabase.from('saved_universities').select('university_id').eq('student_id', id));
  return rows.map((r) => r.university_id);
}
export const setSaved = (id, uniId, on) =>
  on
    ? run(supabase.from('saved_universities').insert({ student_id: id, university_id: uniId }))
    : run(supabase.from('saved_universities').delete().eq('student_id', id).eq('university_id', uniId));

// ---------- profile / family ----------
export const linkChild = (code) => run(supabase.rpc('link_child', { p_code: code }));
export const unlinkChild = (parentId, studentId) =>
  run(supabase.from('parent_links').delete().eq('parent_id', parentId).eq('student_id', studentId));
export const updateMyProfile = (id, values) => run(supabase.from('profiles').update(values).eq('id', id));
export const getMyParents = (studentId) =>
  run(supabase.from('parent_links').select('parent:profiles!parent_links_parent_id_fkey(id, full_name, email)').eq('student_id', studentId));

// ---------- admin ----------
export const adminListProfiles = () => run(supabase.from('profiles').select('*').order('created_at', { ascending: false }));
export const adminSetRole = (id, role) => run(supabase.from('profiles').update({ role, onboarded: true }).eq('id', id));

const count = async (table, filter) => {
  let q = supabase.from(table).select('*', { count: 'exact', head: true });
  if (filter) q = filter(q);
  const { count: n, error } = await q;
  if (error) throw error;
  return n || 0;
};
export async function adminStats() {
  const safe = (p) => p.catch(() => 0); // tables from migration-004 may not exist yet
  const [students, parents, admins, universities, careers, assessments, academic, links, parentForms, skills, recs] = await Promise.all([
    count('profiles', (q) => q.eq('role', 'student')),
    count('profiles', (q) => q.eq('role', 'parent')),
    count('profiles', (q) => q.eq('role', 'admin')),
    count('universities'),
    count('careers'),
    count('assessments', (q) => q.eq('completed', true)),
    count('academic_records'),
    count('parent_links'),
    count('parent_responses'),
    safe(count('skill_progress', (q) => q.eq('status', 'completed'))),
    safe(count('career_recommendations')),
  ]);
  return { students, parents, admins, universities, careers, assessments, academic, links, parentForms, skills, recs };
}
export const saveUniversity = (u) => {
  const { id, created_at, ...values } = u;
  return id
    ? run(supabase.from('universities').update(values).eq('id', id))
    : run(supabase.from('universities').insert(values));
};
export const deleteUniversity = (id) => run(supabase.from('universities').delete().eq('id', id));
export const saveCareer = (c, isNew) => {
  careersCache = null;
  return isNew ? run(supabase.from('careers').insert(c)) : run(supabase.from('careers').update(c).eq('slug', c.slug));
};
export const deleteCareer = (slug) => { careersCache = null; return run(supabase.from('careers').delete().eq('slug', slug)); };

// ---------- small hook: load something, with loading / error / retry ----------
export function useLoad(loader, deps) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      setState({ loading: false, error: null, data: await loader() });
    } catch (e) {
      setState({ loading: false, error: e.message || 'Something went wrong', data: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}
