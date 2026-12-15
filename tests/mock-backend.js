// Dev-only fake Supabase for testing signed-in screens without real accounts.
// Intercepts fetch() calls to the project URL and answers from in-memory tables (TEST DATA ONLY).
// Nothing is sent to the real database. Writes stay in this browser tab.

const STUDENT = '00000000-0000-4000-8000-000000000001';
const PARENT = '00000000-0000-4000-8000-000000000002';
const ADMIN = '00000000-0000-4000-8000-000000000003';

const roadmap = (skills) => skills.map((skill) => ({ skill, topics: [`${skill} basics`, `${skill} practice`], resources: [{ title: 'Khan Academy', url: 'https://www.khanacademy.org' }] }));
const career = (slug, name, field, key, program, skills) => ({
  slug, name, field, key_subjects: key, program, description: `Test description for ${name}.`, skills,
  education_path: `FSc → ${program}`, opportunities: ['Industry', 'Research'], advantages: ['Good demand'], challenges: ['Competitive'],
  future_scope: 'Growing field.', roadmap: roadmap(skills),
});

function seed(role) {
  const t = (d) => new Date(Date.now() - d * 86400000).toISOString();
  return {
    profiles: [
      { id: STUDENT, full_name: 'Test Student', email: 'test.student@careerpath.test', role: 'student', onboarded: true, link_code: 'A1B2C3D4', city: 'Peshawar', education_level: 'inter_complete', institution: 'Test College' },
      { id: PARENT, full_name: 'Test Parent', email: 'test.parent@careerpath.test', role: 'parent', onboarded: true, link_code: 'E5F6A7B8' },
      { id: ADMIN, full_name: 'Test Admin', email: 'test.admin@careerpath.test', role: 'admin', onboarded: true, link_code: 'C9D0E1F2' },
    ],
    parent_links: [{ parent_id: PARENT, student_id: STUDENT }],
    academic_records: [{
      student_id: STUDENT, matric_obtained: 952, matric_total: 1100, inter_obtained: 868, inter_total: 1100, updated_at: t(2), dmc_details: {},
      subjects: [
        { name: 'English', obtained: 139, total: 200, level: 'inter' }, { name: 'Urdu', obtained: 144, total: 200, level: 'inter' },
        { name: 'Islamiyat', obtained: 44, total: 50, level: 'inter' }, { name: 'Pakistan Studies', obtained: 41, total: 50, level: 'inter' },
        { name: 'Mathematics', obtained: 175, total: 200, level: 'inter' }, { name: 'Physics', obtained: 169, total: 200, level: 'inter' },
        { name: 'Computer Science', obtained: 156, total: 200, level: 'inter' },
      ],
    }],
    assessments: [{ student_id: STUDENT, completed: true, updated_at: t(1), answers: { q1: 'tech', q2: 'tech', q3: 'engineering', q4: 'tech', q5: 'business', q6: 'tech', q7: 'tech', q8: 'engineering', q9: 'tech', q10: 'tech', q11: 'medical', q12: 'tech', q13: 'software' } }],
    parent_responses: role === 'parent-empty' ? [] : [{ student_id: STUDENT, filled_by: PARENT, preferred_fields: ['tech', 'engineering'], monthly_budget: '25k-50k', max_fee: 400000, preferred_city: 'Islamabad', hostel_needed: true, updated_at: t(3) }],
    careers: [
      career('computer-science', 'Computer Science', 'tech', ['Mathematics', 'Computer Science'], 'BS Computer Science', ['Programming', 'Problem solving', 'Mathematics', 'Logical thinking']),
      career('software-engineering', 'Software Engineering', 'tech', ['Mathematics', 'Computer Science'], 'BS Software Engineering', ['Programming', 'Teamwork', 'Testing', 'Design']),
      career('electrical-engineering', 'Electrical Engineering', 'engineering', ['Mathematics', 'Physics'], 'BS Electrical Engineering', ['Circuits', 'Mathematics', 'Physics', 'Problem solving']),
      career('medicine', 'Medicine (MBBS)', 'medical', ['Biology', 'Chemistry'], 'MBBS', ['Biology', 'Chemistry', 'Empathy', 'Communication']),
      career('business-administration', 'Business Administration', 'business', ['Mathematics', 'English'], 'BBA', ['Communication', 'Leadership', 'Accounting', 'Excel']),
    ],
    universities: [
      { id: 1, short_name: 'NUST', name: 'National University of Sciences & Technology', city: 'Islamabad', sector: 'public', fee_per_year: 350000, min_merit: 75, programs: ['BS Computer Science', 'BS Software Engineering', 'BS Electrical Engineering', 'BBA'], hostel: true, aliases: [], data_status: 'sample', website: 'https://nust.edu.pk' },
      { id: 2, short_name: 'FAST-NUCES', name: 'National University of Computer and Emerging Sciences', city: 'Islamabad', sector: 'private', fee_per_year: 380000, min_merit: 70, programs: ['BS Computer Science', 'BS Software Engineering', 'BS Electrical Engineering'], hostel: false, aliases: ['FAST', 'NUCES'], data_status: 'sample', website: 'https://nu.edu.pk' },
      { id: 3, short_name: 'UET Peshawar', name: 'University of Engineering & Technology Peshawar', city: 'Peshawar', sector: 'public', fee_per_year: 120000, min_merit: 70, programs: ['BS Electrical Engineering', 'BS Computer Science'], hostel: true, aliases: ['UET'], data_status: 'sample', website: 'https://uetpeshawar.edu.pk' },
      { id: 4, short_name: 'KMU', name: 'Khyber Medical University', city: 'Peshawar', sector: 'public', fee_per_year: 150000, min_merit: 88, programs: ['MBBS'], hostel: true, aliases: [], data_status: 'sample', website: 'https://kmu.edu.pk' },
    ],
    cv_profiles: [{ student_id: STUDENT, skills: ['Python', 'Problem solving'], interests: ['Robotics'], achievements: [], field_signals: { tech: 6, engineering: 3, medical: 0, business: 1 }, updated_at: t(4) }],
    saved_universities: [{ student_id: STUDENT, university_id: 2 }],
    skill_progress: [
      { student_id: STUDENT, career_slug: 'computer-science', skill: 'Programming', status: 'completed', updated_at: t(1) },
      { student_id: STUDENT, career_slug: 'computer-science', skill: 'Mathematics', status: 'in_progress', updated_at: t(0) },
    ],
    assessment_questions: [],
    career_recommendations: [],
    test_results: [],
    mock_attempts: [],
  };
}

// Same rules as the database trigger (supabase/migration-005-marks-integrity.sql)
function checkAcademic(row) {
  const seen = new Set();
  for (const s of row.subjects || []) {
    if (!(s.total > 0)) return `Total marks for ${s.name} must be more than 0`;
    if (s.obtained < 0) return `Obtained marks for ${s.name} cannot be negative`;
    if (s.obtained > s.total) return `Obtained marks for ${s.name} (${s.obtained}) are more than its total marks (${s.total})`;
    const k = `${s.level || 'matric'}|${String(s.name).toLowerCase()}`;
    if (seen.has(k)) return `${s.name} is listed twice`;
    seen.add(k);
  }
  return null;
}

const json = (body, status = 200) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Options: ?fresh=1 starts with no academic record; ?reset=1 drops what was saved in this tab.
// The fake database is kept in sessionStorage so a page refresh keeps saved marks (like the real one).
export function install(role = 'student') {
  const q = new URLSearchParams(location.search);
  const KEY = 'cp-mock-db';
  if (q.get('reset') || q.get('fresh')) sessionStorage.removeItem(KEY);
  const stored = sessionStorage.getItem(KEY);
  const db = stored ? JSON.parse(stored) : seed(role);
  if (!stored && q.get('fresh')) db.academic_records = [];
  const persist = () => sessionStorage.setItem(KEY, JSON.stringify(db));
  persist();
  window.__mockDb = db;
  window.__mockWrites = [];
  const me = role.startsWith('parent') ? PARENT : role === 'admin' ? ADMIN : STUDENT;
  if (!db.profiles.some((p) => p.id === ADMIN)) seed('student').profiles.filter((p) => p.id === ADMIN).forEach((p) => db.profiles.push(p));
  const user = db.profiles.find((p) => p.id === me);
  const url = import.meta.env.VITE_SUPABASE_URL;
  const ref = new URL(url).hostname.split('.')[0];
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: me, exp, role: 'authenticated' })}.mock`;
  localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({
    access_token: token, refresh_token: 'mock', token_type: 'bearer', expires_in: 3600, expires_at: exp,
    user: { id: me, email: user.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} },
  }));
  localStorage.setItem('cp-active-child', STUDENT);

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const href = typeof input === 'string' ? input : input.url;
    if (!href.startsWith(url)) return realFetch(input, init);
    const u = new URL(href);
    const method = (init.method || 'GET').toUpperCase();
    if (u.pathname.startsWith('/auth/v1/')) {
      if (u.pathname.endsWith('/user')) return json({ id: me, email: user.email, aud: 'authenticated' });
      return json({});
    }
    if (u.pathname.startsWith('/rest/v1/rpc/')) return json(null);
    const table = u.pathname.replace('/rest/v1/', '');
    const rows = db[table] || (db[table] = []);
    const filters = [...u.searchParams.entries()].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k));
    const match = (r) => filters.every(([k, v]) => {
      if (v.startsWith('eq.')) return String(r[k]) === v.slice(3);
      if (v.startsWith('in.(')) return v.slice(4, -1).split(',').includes(String(r[k]));
      return true;
    });
    if (method === 'GET' || method === 'HEAD') {
      let out = rows.filter(match);
      if (table === 'parent_links') out = out.map((l) => ({ ...l, student: db.profiles.find((p) => p.id === l.student_id) }));
      const headers = new Headers(init.headers || {});
      if ((headers.get('Accept') || '').includes('vnd.pgrst.object')) return out.length ? json(out[0]) : json({ message: 'not found', code: 'PGRST116' }, 406);
      return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json', 'Content-Range': `0-${out.length}/${out.length}` } });
    }
    const body = init.body ? JSON.parse(init.body) : {};
    const list = Array.isArray(body) ? body : [body];
    if (table === 'academic_records') {
      for (const r of list) {
        const err = checkAcademic(r);
        if (err) return json({ message: err, code: '23514' }, 400);
      }
    }
    if (method === 'DELETE') { db[table] = rows.filter((r) => !match(r)); persist(); return json(null, 204); }
    for (const r of list) {
      const key = ['student_id', 'id'].find((k) => r[k] !== undefined);
      const i = key && table !== 'test_results' ? rows.findIndex((x) => x[key] === r[key] && (table !== 'skill_progress' || (x.skill === r.skill && x.career_slug === r.career_slug))) : -1;
      if (i >= 0) rows[i] = { ...rows[i], ...r }; else rows.push(r);
    }
    persist();
    window.__mockWrites.push({ table, method, body: list });
    return json(list, 201);
  };
}
