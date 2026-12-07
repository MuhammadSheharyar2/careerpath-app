// Questions, form options and the recommendation logic.

export const FIELDS = {
  tech: 'Computer Science / IT',
  engineering: 'Engineering',
  medical: 'Medical',
  business: 'Business',
};

export const DEFAULT_SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'English'];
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
export function computeRecommendations({ academic, assessment, parent, careers }) {
  const overall = overallPercent(academic);
  const answers = Object.values(assessment?.answers || {});
  const subjects = (academic?.subjects || []).filter((s) => num(s.total) > 0 && num(s.obtained) !== null);
  const parentFields = parent?.preferred_fields || [];

  return (careers || [])
    .map((c) => {
      const keySubjects = subjects.filter((s) => c.key_subjects.includes(s.name));
      const subjectAvg = keySubjects.length
        ? keySubjects.reduce((sum, s) => sum + (num(s.obtained) / num(s.total)) * 100, 0) / keySubjects.length
        : null;
      const academicScore = subjectAvg ?? overall ?? 50;
      const hits = answers.filter((a) => a === c.field).length;
      const interest = answers.length ? (hits / answers.length) * 100 : 50;
      const parentLikes = parentFields.includes(c.field);
      const parentScore = parentFields.length ? (parentLikes ? 100 : 30) : 50;
      const match = Math.round(0.35 * academicScore + 0.45 * interest + 0.2 * parentScore);

      const reasons = [
        keySubjects.length
          ? `Your ${keySubjects.map((s) => s.name).join(' & ')} marks average ${Math.round(academicScore)}%.`
          : `Your overall marks are ${Math.round(academicScore)}%.`,
        `${hits} of ${answers.length} assessment answers showed interest in ${FIELDS[c.field]}.`,
        parentFields.length
          ? parentLikes ? 'Your parents also prefer this field.' : "This is not one of your parents' preferred fields."
          : 'Parent questionnaire not filled yet.',
      ];
      return { ...c, match, level: levelFor(match), reasons, academicScore, interest, hits, parentLikes };
    })
    .sort((a, b) => b.match - a.match || b.academicScore - a.academicScore);
}

// Compare the student's percentage with a university's minimum merit
export function eligibility(uni, studentPercent) {
  if (studentPercent === null || studentPercent === undefined || uni.min_merit === null) return null;
  if (studentPercent >= uni.min_merit) return { key: 'ok', label: 'Eligible' };
  if (studentPercent >= uni.min_merit - 5) return { key: 'close', label: 'Close to merit' };
  return { key: 'low', label: 'Below merit' };
}

export const formatPKR = (n) => (n === null || n === undefined ? '—' : `PKR ${Number(n).toLocaleString('en-PK')}`);
