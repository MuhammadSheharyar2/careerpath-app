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

/**
 * Match score (0–100) for every career:
 *   35% academic marks (key subjects if entered, otherwise overall percentage)
 *   45% interests from the assessment answers
 *   20% parent questionnaire (preferred fields)
 */
export function computeRecommendations({ academic, assessment, parent, careers, cv }) {
  const cvSignals = cv?.field_signals || {};
  const overall = overallPercent(academic);
  const { tiebreak, ...rest } = assessment?.answers || {};
  const answers = Object.values(rest);
  const subjects = currentSubjects(academic).filter((s) => num(s.total) > 0 && num(s.obtained) !== null);
  const parentFields = parent?.preferred_fields || [];

  return (careers || [])
    .map((c) => {
      const keySubjects = subjects.filter((s) => c.key_subjects.includes(s.name));
      const weights = SUBJECT_WEIGHTS[c.slug] || {};
      const weightSum = keySubjects.reduce((sum, s) => sum + (weights[s.name] ?? 1), 0);
      const subjectAvg = keySubjects.length
        ? keySubjects.reduce((sum, s) => sum + (num(s.obtained) / num(s.total)) * 100 * (weights[s.name] ?? 1), 0) / weightSum
        : null;
      const academicScore = subjectAvg ?? overall ?? 50;
      const hits = answers.filter((a) => a === c.field).length;
      const interest = answers.length ? (hits / answers.length) * 100 : 50;
      const parentLikes = parentFields.includes(c.field);
      const parentScore = parentFields.length ? (parentLikes ? 100 : 30) : 50;
      // A tie-break answer ("which of these two do you prefer?") adds 5 points to that field
      const bonus = tiebreak === c.field ? 5 : 0;
      // CV evidence (0-10 per field) adds up to 4 points
      const cvScore = Math.max(0, Math.min(10, Number(cvSignals[c.field]) || 0));
      const cvBonus = (cvScore / 10) * 4;
      const exact = 0.35 * academicScore + 0.45 * interest + 0.2 * parentScore + bonus + cvBonus;
      const match = Math.min(100, Math.round(exact));

      const reasons = [
        keySubjects.length
          ? `Your ${keySubjects.map((s) => s.name).join(' & ')} marks average ${Math.round(academicScore)}%.`
          : `Your overall marks are ${Math.round(academicScore)}%.`,
        `${hits} of ${answers.length} assessment answers showed interest in ${FIELDS[c.field]}.`,
        parentFields.length
          ? parentLikes ? 'Your parents also prefer this field.' : "This is not one of your parents' preferred fields."
          : 'Parent questionnaire not filled yet.',
      ];
      if (bonus) reasons.push('You chose this field when two fields were close.');
      if (cvScore >= 5) reasons.push('Your CV shows skills and activities related to this field.');
      return { ...c, match, exact, level: levelFor(match), reasons, academicScore, interest, hits, parentLikes };
    })
    .sort((a, b) => b.exact - a.exact || b.academicScore - a.academicScore || b.interest - a.interest);
}

/**
 * Picks ONE best field (tech / engineering / medical / business) from the career scores.
 * Each field's score is its best career's score. If the top two fields are within
 * 3 points and the student hasn't chosen yet, `needsTiebreak` asks them to choose.
 */
export function bestField(recs, answers = {}) {
  const byField = {};
  for (const r of recs) if (!byField[r.field] || r.exact > byField[r.field].exact) byField[r.field] = r;
  const ranked = Object.values(byField).sort((a, b) => b.exact - a.exact || b.academicScore - a.academicScore || b.interest - a.interest);
  const [top, second] = ranked;
  if (!top) return null;
  const gap = second ? top.exact - second.exact : 100;
  const reasons = [];
  if (second) {
    if (top.interest > second.interest) reasons.push(`more of your assessment answers (${top.hits}) pointed to ${FIELDS[top.field]} than to ${FIELDS[second.field]} (${second.hits})`);
    if (top.academicScore > second.academicScore) reasons.push(`your marks in its key subjects are higher (${Math.round(top.academicScore)}% vs ${Math.round(second.academicScore)}%)`);
    if (top.parentLikes && !second.parentLikes) reasons.push('your parents prefer it');
    if (answers.tiebreak === top.field) reasons.push('you chose it when the two fields were close');
  }
  return {
    field: top.field,
    label: FIELDS[top.field],
    career: top,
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
