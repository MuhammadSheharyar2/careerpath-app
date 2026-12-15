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
export function computeRecommendations({ academic, assessment, parent, careers, cv, universities, questions }) {
  const cvSignals = cv?.field_signals || {};
  const overall = overallPercent(academic);
  const all = assessment?.answers || {};
  // Answers are tagged with a field (tech / engineering / medical / business) or a career slug,
  // so the scoring works with the built-in questions and with questions edited by the admin.
  const answerValues = Object.entries(all).filter(([k]) => k !== 'tiebreak').map(([, v]) => v).filter(Boolean);
  const fieldAnswers = answerValues.filter((v) => v in FIELDS);
  const specAnswers = answerValues.filter((v) => !(v in FIELDS));
  const optionLabel = Object.fromEntries((questions || QUESTIONS).flatMap((q) => q.options.map(([tag, label]) => [`${q.id}:${tag}`, label])));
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

      // Transparent breakdown: weight × factor score = points
      const factors = [
        { key: 'interest', label: 'Interest (assessment)', weight: 35, score: interest },
        { key: 'spec', label: 'Specialisation answers', weight: 10, score: specScore },
        { key: 'academic', label: 'Key-subject marks', weight: 20, score: academicScore },
        { key: 'admission', label: 'Admission chance', weight: 25, score: admissionScore },
        { key: 'parent', label: 'Parent preference', weight: 10, score: parentScore },
      ];
      const matchedAnswers = Object.entries(all)
        .filter(([k, v]) => k !== 'tiebreak' && (v === c.field || v === c.slug))
        .map(([k, v]) => optionLabel[`${k}:${v}`]).filter(Boolean);
      const keyMarks = c.key_subjects.map((name) => {
        const s = keySubjects.find((k) => k.name === name);
        return { name, pct: s ? Math.round((num(s.obtained) / num(s.total)) * 100) : null };
      });
      const improve = [];
      if (!streamOk) improve.push(`This degree needs ${req.text}, which is not in your subjects.`);
      keyMarks.filter((k) => k.pct !== null && k.pct < 70).forEach((k) => improve.push(`Raise your ${k.name} marks (now ${k.pct}%); it is a key subject for ${c.name}.`));
      if (streamOk && admission.status === 'close') improve.push(`You need about ${Math.ceil(admission.minNeeded - overall)}% more aggregate (or a strong entry test) to reach the lowest merit of ${admission.minNeeded}%.`);
      if (streamOk && admission.status === 'no') improve.push(`The lowest merit for ${c.program} in our list is ${admission.minNeeded}% (you have ${overall}%). Consider related degrees or improving through the entry test.`);
      if (fieldAnswers.length && hits <= fieldAnswers.length / 4) improve.push(`Few of your answers showed interest in ${FIELDS[c.field]}; explore it (videos, a short course) before deciding.`);

      const item = { ...c, match, exact, level: streamOk ? levelFor(match) : "Not open to you", academicScore, interest, hits, specHits, parentLikes, admission, admissionScore, streamOk, requiredText: req.text, factors, cvBonus, bonus, matchedAnswers, keyMarks, improve, fieldAnswerCount: fieldAnswers.length };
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
    // Ranked by the real score (no artificial spacing between careers)
    .sort((a, b) => b.exact - a.exact || b.admissionScore - a.admissionScore || b.academicScore - a.academicScore);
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

// ---------------------------------------------------------------------------
// University recommendations (0-100), documented in METHODOLOGY.md:
//   35 program fit   – offers the top career's degree (35) or another top-3 career's degree (20)
//   30 eligibility   – marks ≥ minimum merit (30), within 5% (15), unknown (15), below (0)
//   20 affordability – yearly fee ≤ family budget (20), up to 20% over (8), above (0), unknown (10)
//   10 location      – in the preferred city (10), no preference (5), other city (0)
//    5 hostel        – needed & available (5), needed & missing (0), not needed / unknown (5 / 2.5)
// ---------------------------------------------------------------------------
const BUDGET_UPPER = { 'Under PKR 10,000': 10000, 'PKR 10,000 – 20,000': 20000, 'PKR 20,000 – 40,000': 40000, 'PKR 40,000 – 80,000': 80000 };

/** Yearly fee limit from the parent questionnaire (max yearly fee, else monthly budget × 12). */
export function yearlyBudget(parent) {
  if (!parent) return null;
  if (parent.max_fee) return Number(parent.max_fee);
  const m = BUDGET_UPPER[parent.monthly_budget];
  return m ? m * 12 : null;
}

export function scoreUniversity(u, { topProgram, otherPrograms = [], percent, parent }) {
  const reasons = [];
  const offersTop = topProgram && u.programs.includes(topProgram);
  const offersOther = otherPrograms.find((p) => u.programs.includes(p));
  const program = offersTop ? 35 : offersOther ? 20 : 0;
  if (offersTop) reasons.push(`Offers ${topProgram}, your top recommended degree`);
  else if (offersOther) reasons.push(`Offers ${offersOther} (one of your recommended careers)`);

  const e = eligibility(u, percent);
  const elig = !e ? 15 : { ok: 30, close: 15, low: 0 }[e.key];
  if (e) reasons.push(e.key === 'ok' ? `Your ${percent}% meets the listed merit (${u.min_merit}%)` : e.key === 'close' ? `Your ${percent}% is within 5% of the listed merit (${u.min_merit}%)` : `Listed merit ${u.min_merit}% is above your ${percent}%`);

  const budget = yearlyBudget(parent);
  let afford = 10;
  if (budget && u.fee_per_year) {
    afford = u.fee_per_year <= budget ? 20 : u.fee_per_year <= budget * 1.2 ? 8 : 0;
    reasons.push(u.fee_per_year <= budget ? 'Fee is within the family budget' : 'Fee is above the family budget');
  }

  const city = parent?.preferred_city;
  const loc = !city || city === 'Any city' ? 5 : u.city === city ? 10 : 0;
  if (city && u.city === city) reasons.push(`In ${city}, the preferred city`);

  const hostel = parent?.hostel_needed === true ? (u.hostel ? 5 : 0) : parent?.hostel_needed === false ? 5 : 2.5;
  if (parent?.hostel_needed && u.hostel) reasons.push('Hostel available');
  if (parent?.hostel_needed && !u.hostel) reasons.push('No hostel, but your family needs one');

  const total = Math.round(program + elig + afford + loc + hostel);
  return { score: total, parts: { program, elig, afford, loc, hostel }, reasons, eligibility: e };
}

// ---------------------------------------------------------------------------
// Skill gap: the career's roadmap skills + the student's own progress.
// Readiness counts only what the student marked: completed = 1, in progress = 0.5.
// Skills typed in the CV are shown as "listed in your CV" but never counted as completed.
// ---------------------------------------------------------------------------
export function skillGap(career, cvSkills = [], progress = []) {
  const roadmap = career.roadmap?.length ? career.roadmap : (career.skills || []).map((skill) => ({ skill, topics: [], resources: [] }));
  const mine = (cvSkills || []).map((s) => s.toLowerCase());
  const rows = roadmap.map((r) => {
    const p = progress.find((x) => x.career_slug === career.slug && x.skill === r.skill);
    const listed = mine.some((m) => m.includes(r.skill.toLowerCase()) || r.skill.toLowerCase().includes(m));
    return { ...r, status: p?.status || 'not_started', listed };
  });
  const done = rows.reduce((s, r) => s + (r.status === 'completed' ? 1 : r.status === 'in_progress' ? 0.5 : 0), 0);
  return { rows, readiness: rows.length ? Math.round((done / rows.length) * 100) : 0 };
}

export const STATUS_LABEL = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' };
