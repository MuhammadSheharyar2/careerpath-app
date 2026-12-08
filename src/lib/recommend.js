// Questions, form options and the recommendation logic.

export const FIELDS = {
  tech: 'Computer Science / IT',
  engineering: 'Engineering',
  medical: 'Medical',
  business: 'Business',
};

export const DEFAULT_SUBJECTS = ['English', 'Urdu', 'Islamiyat', 'Pakistan Studies', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science'];

// Words that identify each subject on a scanned DMC (used by the free OCR fallback)
export const SUBJECT_ALIASES = {
  // longer names first, so "Business Mathematics" is not read as "Mathematics"
  'Business Mathematics': ['business math'],
  'General Science': ['general science'],
  'Tarjuma-tul-Quran': ['tarjuma', 'quran'],
  Economics: ['economics'],
  Civics: ['civics'],
  Accounting: ['accounting', 'accounts'],
  English: ['english'],
  Urdu: ['urdu'],
  Islamiyat: ['islamiyat', 'islamiat', 'islamic'],
  'Pakistan Studies': ['pakistan', 'pak. st', 'pak st', 'mutalia'],
  Mathematics: ['mathematics', 'maths', 'math'],
  Physics: ['physics'],
  Chemistry: ['chemistry'],
  Biology: ['biology'],
  'Computer Science': ['computer'],
};

// How much each key subject counts for each career (so careers in the same field don't tie)
const SUBJECT_WEIGHTS = {
  'computer-science': { Mathematics: 0.5, 'Computer Science': 0.5 },
  'software-engineering': { 'Computer Science': 0.6, Mathematics: 0.4 },
  'artificial-intelligence': { Mathematics: 0.6, 'Computer Science': 0.4 },
  'electrical-engineering': { Physics: 0.6, Mathematics: 0.4 },
  'mechanical-engineering': { Mathematics: 0.5, Physics: 0.5 },
  medicine: { Biology: 0.6, Chemistry: 0.4 },
  pharmacy: { Chemistry: 0.6, Biology: 0.4 },
  'business-administration': { English: 0.6, Mathematics: 0.4 },
  'accounting-finance': { Mathematics: 0.6, English: 0.4 },
};

// Subjects of the student's highest level (Intermediate if entered, otherwise Matric)
export function currentSubjects(academic) {
  const all = academic?.subjects || [];
  const inter = all.filter((s) => s.level === 'inter');
  return inter.length ? inter : all.filter((s) => s.level !== 'inter');
}
export const CITIES = ['Peshawar', 'Islamabad', 'Lahore', 'Karachi', 'Topi, Swabi', 'Any city'];
export const BUDGETS = ['Under PKR 10,000', 'PKR 10,000 – 20,000', 'PKR 20,000 – 40,000', 'PKR 40,000 – 80,000', 'Above PKR 80,000'];

// Each answer adds a point to one field: tech / engineering / medical / business
export const QUESTIONS = [
  { id: 'q1', text: 'Which activity do you enjoy the most?', options: [
    ['tech', 'Solving maths and logic problems'], ['engineering', 'Designing or building machines'],
    ['medical', 'Learning how the human body works'], ['business', 'Managing money and people']] },
  { id: 'q2', text: 'Which subject do you like best?', options: [
    ['tech', 'Computer Science'], ['engineering', 'Physics'], ['medical', 'Biology'], ['business', 'Economics or Accounting']] },
  { id: 'q3', text: 'In your free time you would rather…', options: [
    ['tech', 'Build an app, website or game'], ['engineering', 'Fix or assemble gadgets'],
    ['medical', 'Volunteer to help sick or injured people'], ['business', 'Sell something or plan an event']] },
  { id: 'q4', text: 'Which job sounds the most exciting?', options: [
    ['tech', 'Software developer'], ['engineering', 'Electrical or mechanical engineer'],
    ['medical', 'Doctor or pharmacist'], ['business', 'Business manager or entrepreneur']] },
  { id: 'q5', text: 'What kind of problem do you like to solve?', options: [
    ['tech', 'Puzzles and coding challenges'], ['engineering', 'How machines and circuits work'],
    ['medical', 'Health problems'], ['business', 'How to grow a business']] },
  { id: 'q6', text: 'Where would you like to work?', options: [
    ['tech', 'A tech company or from home'], ['engineering', 'A factory, power plant or site'],
    ['medical', 'A hospital or clinic'], ['business', 'An office or my own business']] },
  { id: 'q7', text: 'Which skill is your strongest?', options: [
    ['tech', 'Logical thinking'], ['engineering', 'Practical, hands-on work'],
    ['medical', 'Caring and patience'], ['business', 'Communication and convincing people']] },
  { id: 'q8', text: 'Which video would you watch first?', options: [
    ['tech', 'New AI tools explained'], ['engineering', 'How a car engine works'],
    ['medical', 'A medical breakthrough'], ['business', 'How a startup became successful']] },
  { id: 'q9', text: 'In a group project you usually…', options: [
    ['tech', 'Make the website or presentation'], ['engineering', 'Build the model'],
    ['medical', 'Look after team members and research facts'], ['business', 'Lead the team and divide the work']] },
  { id: 'q10', text: 'What matters most to you in a future job?', options: [
    ['tech', 'Working with new technology'], ['engineering', 'Building real things'],
    ['medical', 'Helping people'], ['business', 'Earning well and growing wealth']] },
  // Specialisation questions: each option points to one career, not a whole field
  { id: 'q11', spec: true, text: 'Which of these would you enjoy the most as a job?', options: [
    ['medicine', 'Treating patients as a doctor'], ['pharmacy', 'Making and testing medicines'],
    ['software-engineering', 'Building apps and websites'], ['electrical-engineering', 'Designing electric circuits and power systems']] },
  { id: 'q12', spec: true, text: 'Which task sounds the most interesting?', options: [
    ['artificial-intelligence', 'Teaching computers to think (AI)'], ['computer-science', 'Solving coding and algorithm puzzles'],
    ['mechanical-engineering', 'Designing engines and machines'], ['business-administration', 'Running and growing a company']] },
  { id: 'q13', spec: true, text: 'Where would you rather spend your working day?', options: [
    ['medicine', 'In a hospital with patients'], ['pharmacy', 'In a lab or pharmacy with medicines'],
    ['accounting-finance', 'Working with money, accounts and investments'], ['software-engineering', 'In a software team building products']] },
];

const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

export const percent = (obtained, total) => {
  const o = num(obtained); const t = num(total);
  return o !== null && t ? Math.round((o / t) * 1000) / 10 : null;
};

// Intermediate marks if entered, otherwise Matric
export function overallPercent(a) {
  if (!a) return null;
  return percent(a.inter_obtained, a.inter_total) ?? percent(a.matric_obtained, a.matric_total);
}

export const isAcademicComplete = (a) => overallPercent(a) !== null;
export const isAssessmentComplete = (s) => Boolean(s?.completed);
export const isParentComplete = (p) => Boolean(p && p.preferred_fields?.length);

export function levelFor(match) {
  if (match >= 75) return 'Highly Recommended';
  if (match >= 55) return 'Recommended';
  return 'Possible option';
}

// Subjects a student must have studied for each field (checked only when subjects are entered)
const REQUIRED = {
  medical: { all: ['Biology'], text: 'Biology (FSc Pre-Medical)' },
  engineering: { all: ['Physics', 'Mathematics'], text: 'Physics and Mathematics (FSc Pre-Engineering)' },
  tech: { any: ['Mathematics', 'Computer Science'], text: 'Mathematics or Computer Science' },
  business: {},
};

/** Universities offering this career's program, split by the student's chance of admission. */
export function admissionFor(career, universities, studentPercent) {
  const offering = (universities || []).filter((u) => u.programs.includes(career.program));
  if (!offering.length) return { status: 'none', offering: 0, eligible: [], close: [], minNeeded: null };
  const minNeeded = Math.min(...offering.map((u) => Number(u.min_merit) || 0));
  if (studentPercent === null || studentPercent === undefined) return { status: 'unknown', offering: offering.length, eligible: [], close: [], minNeeded };
  const eligible = offering.filter((u) => studentPercent >= Number(u.min_merit)).sort((x, y) => y.min_merit - x.min_merit);
  const close = offering.filter((u) => studentPercent < Number(u.min_merit) && studentPercent >= Number(u.min_merit) - 5);
  // How comfortably the marks clear the merit of the universities that accept them (0-1)
  const share = eligible.length / offering.length;
  const margin = eligible.length
    ? eligible.reduce((s, u) => s + (studentPercent - Number(u.min_merit)), 0) / eligible.length
    : 0;
  const strength = eligible.length ? 0.5 * share + 0.5 * Math.min(1, margin / 20) : 0;
  return { status: eligible.length ? 'yes' : close.length ? 'close' : 'no', offering: offering.length, eligible, close, minNeeded, strength, studentPercent };
}

export function admissionText(c) {
  const a = c.admission;
  if (!a || a.status === 'none') return null;
  if (!c.streamOk) return `You cannot get admission in ${c.program}: it needs ${c.requiredText}.`;
  if (a.status === 'yes') return `You can get admission in ${c.program}: ${a.eligible.length} of ${a.offering} universities accept your marks (e.g. ${a.eligible.slice(0, 3).map((u) => u.short_name).join(', ')}).`;
  if (a.status === 'close') return `You may get admission in ${c.program} at ${a.close.length} ${a.close.length === 1 ? 'university' : 'universities'} if your merit improves a little (from ${a.minNeeded}%; you have ${a.studentPercent}%).`;
  if (a.status === 'no') return `Admission in ${c.program} is unlikely: it needs at least ${a.minNeeded}% merit (you have ${a.studentPercent}%).`;
  return null;
}

/**
 * Match score (0-100) for every career:
 *   35% field interest (assessment questions 1-10)
 *   10% specialisation (assessment questions 11-13 name single careers)
 *   20% marks in the career's key subjects
 *   25% chance of admission (marks vs. universities' minimum merit for the program)
 *   10% parents' preferred fields
 *   + up to 4 points from the CV, + 5 if the student picked this field in a tie-break.
 * A career whose required subjects the student did not study (e.g. MBBS without Biology)
 * gets no academic or admission points and its score is cut to 40%.
 */
export function computeRecommendations({ academic, assessment, parent, careers, cv, universities }) {
  const cvSignals = cv?.field_signals || {};
  const overall = overallPercent(academic);
  const all = assessment?.answers || {};
  const fieldAnswers = QUESTIONS.filter((q) => !q.spec).map((q) => all[q.id]).filter(Boolean);
  const specAnswers = QUESTIONS.filter((q) => q.spec).map((q) => all[q.id]).filter(Boolean);
  const subjects = currentSubjects(academic).filter((s) => num(s.total) > 0 && num(s.obtained) !== null);
  const knowStream = subjects.length >= 3;
  const parentFields = parent?.preferred_fields || [];

  return (careers || [])
    .map((c) => {
      const req = REQUIRED[c.field] || {};
      const names = subjects.map((s) => s.name);
      const streamOk = !knowStream
        || ((!req.all || req.all.every((n) => names.includes(n))) && (!req.any || req.any.some((n) => names.includes(n))));

      const keySubjects = subjects.filter((s) => c.key_subjects.includes(s.name));
      const weights = SUBJECT_WEIGHTS[c.slug] || {};
      // Every key subject counts with its own weight; a key subject without marks counts at the overall %
      const subjectAvg = keySubjects.length || overall !== null
        ? c.key_subjects.reduce((sum, name) => {
          const s = keySubjects.find((k) => k.name === name);
          const pct = s ? (num(s.obtained) / num(s.total)) * 100 : (overall ?? 50);
          return sum + pct * (weights[name] ?? 1 / c.key_subjects.length);
        }, 0) / c.key_subjects.reduce((sum, name) => sum + (weights[name] ?? 1 / c.key_subjects.length), 0)
        : null;
      const academicScore = streamOk ? (subjectAvg ?? overall ?? 50) : 0;

      const hits = fieldAnswers.filter((a) => a === c.field).length;
      const interest = fieldAnswers.length ? (hits / fieldAnswers.length) * 100 : 50;
      const specHits = specAnswers.filter((a) => a === c.slug).length;
      const specScore = specAnswers.length ? Math.min(100, specHits * 60) : 50;

      const admission = admissionFor(c, universities, overall);
      const admissionScore = !streamOk ? 0
        : admission.status === 'yes' ? 70 + 30 * admission.strength
          : { close: 40, no: 0, unknown: 50, none: 30 }[admission.status];

      const parentLikes = parentFields.includes(c.field);
      const parentScore = parentFields.length ? (parentLikes ? 100 : 0) : 50;
      const bonus = all.tiebreak === c.field ? 5 : 0;
      const cvScore = Math.max(0, Math.min(10, Number(cvSignals[c.field]) || 0));
      const cvBonus = (cvScore / 10) * 4;

      const raw = 0.35 * interest + 0.1 * specScore + 0.2 * academicScore + 0.25 * admissionScore + 0.1 * parentScore + bonus + cvBonus;
      // Not studied the required subjects (e.g. MBBS without Biology): this career is not open to the student
      const exact = streamOk ? raw : raw * 0.4;
      const match = Math.min(100, Math.round(exact));

      const item = { ...c, match, exact, level: streamOk ? levelFor(match) : "Not open to you", academicScore, interest, hits, specHits, parentLikes, admission, admissionScore, streamOk, requiredText: req.text };
      const reasons = [];
      const adm = admissionText(item);
      if (adm) reasons.push(adm);
      if (streamOk) {
        const missing = c.key_subjects.filter((n) => !keySubjects.some((k) => k.name === n));
        reasons.push(`Your score in its key subjects (${c.key_subjects.join(' & ')}) is ${Math.round(academicScore)}%${missing.length && overall !== null ? ` (no marks entered for ${missing.join(' & ')}, so your overall ${overall}% was used)` : ''}.`);
      }
      reasons.push(`${hits} of ${fieldAnswers.length} assessment answers showed interest in ${FIELDS[c.field]}.`);
      if (specHits) reasons.push(`You picked ${c.name} in ${specHits === 1 ? 'a specialisation question' : specHits + ' specialisation questions'}.`);
      if (parentFields.length) reasons.push(parentLikes ? 'Your parents also prefer this field.' : "This is not one of your parents' preferred fields.");
      if (bonus) reasons.push('You chose this field when two fields were close.');
      if (cvScore >= 5) reasons.push('Your CV shows skills and activities related to this field.');
      return { ...item, reasons };
    })
    .sort((a, b) => b.exact - a.exact || b.admissionScore - a.admissionScore || b.academicScore - a.academicScore)
    // Ranked list: keep at least 4 points between neighbours so no two careers look tied
    .reduce((list, r) => {
      const prev = list.length ? list[list.length - 1].match : Infinity;
      const match = Math.max(1, Math.min(r.match, prev - 4));
      list.push({ ...r, match, level: r.streamOk ? levelFor(match) : r.level });
      return list;
    }, []);
}

/**
 * Picks ONE best field from the career scores (a field's score = its best career's score).
 * Within that field the recommended career is the highest-scoring one where admission is
 * possible (e.g. Pharm-D instead of MBBS when MBBS merit is out of reach).
 */
export function bestField(recs, answers = {}) {
  const byField = {};
  for (const r of recs) if (!byField[r.field] || r.exact > byField[r.field].exact) byField[r.field] = r;
  const ranked = Object.values(byField).sort((a, b) => b.exact - a.exact || b.admissionScore - a.admissionScore);
  const [top, second] = ranked;
  if (!top) return null;
  const inField = recs.filter((r) => r.field === top.field);
  const reachable = inField.find((r) => r.streamOk && r.admission?.status === 'yes');
  const career = reachable || top;
  const skipped = reachable && reachable.slug !== top.slug ? top : null;
  const gap = second ? top.exact - second.exact : 100;
  const reasons = [];
  if (second) {
    if (top.interest > second.interest) reasons.push(`more of your answers (${top.hits}) pointed to ${FIELDS[top.field]} than to ${FIELDS[second.field]} (${second.hits})`);
    if (top.admissionScore > second.admissionScore) reasons.push('your marks give you a better chance of admission');
    if (top.academicScore > second.academicScore) reasons.push(`your key-subject marks are higher (${Math.round(top.academicScore)}% vs ${Math.round(second.academicScore)}%)`);
    if (top.parentLikes && !second.parentLikes) reasons.push('your parents prefer it');
    if (answers.tiebreak === top.field) reasons.push('you chose it when the two fields were close');
  }
  return {
    field: top.field,
    label: FIELDS[top.field],
    career,
    skipped,
    admission: admissionText(career),
    runnerUp: second ? { field: second.field, label: FIELDS[second.field], career: second } : null,
    gap: Math.round(gap * 10) / 10,
    needsTiebreak: Boolean(second) && gap < 3 && !answers.tiebreak,
    reasons,
  };
}

// Compare the student's percentage with a university's minimum merit
export function eligibility(uni, studentPercent) {
  if (studentPercent === null || studentPercent === undefined || uni.min_merit === null) return null;
  if (studentPercent >= uni.min_merit) return { key: 'ok', label: 'Eligible' };
  if (studentPercent >= uni.min_merit - 5) return { key: 'close', label: 'Close to merit' };
  return { key: 'low', label: 'Below merit' };
}

export const formatPKR = (n) => (n === null || n === undefined ? '—' : `PKR ${Number(n).toLocaleString('en-PK')}`);
