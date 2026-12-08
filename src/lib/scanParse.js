// Turns OCR text into structured data when the AI scanner isn't set up.
// The results are a best guess: the app always asks the student to check them.
import { SUBJECT_ALIASES } from './recommend.js';

// ---------- DMC (marks certificate) ----------
const COMMON_MAX = [100, 75, 150, 200, 50, 60, 65, 85, 25];
const GRAND_MAX = [1100, 1200, 1050, 1000, 550, 600, 525, 505, 850];

// Fix common OCR mistakes inside numbers: O→0, l/I/|→1, S→5, B→8 when next to digits
const fixDigits = (line) => line
  .replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0')
  .replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, '1')
  .replace(/(?<=\d)S|S(?=\d)/g, '5')
  .replace(/(?<=\d)B(?=\d)/g, '8');

export function parseDmcText(text) {
  const lines = text.split('\n').map((l) => fixDigits(l.trim())).filter(Boolean);
  const subjects = [];
  let totalObtained = null;
  let totalMax = null;
  for (const line of lines) {
    const nums = (line.match(/\d{1,4}/g) || []).map(Number);
    if (!nums.length) continue;
    const lower = line.toLowerCase();
    if (/grand\s*total|total\s*marks|^total/.test(lower)) {
      const max = nums.find((n) => GRAND_MAX.includes(n)) ?? Math.max(...nums);
      const obt = nums.filter((n) => n !== max && n <= max).sort((a, b) => b - a)[0];
      if (max > 300 && obt) { totalMax = max; totalObtained = obt; }
      continue;
    }
    const subject = Object.entries(SUBJECT_ALIASES).find(([, aliases]) => aliases.some((a) => lower.includes(a)));
    if (!subject || subjects.some((s) => s.name === subject[0])) continue;
    const small = nums.filter((n) => n <= 200);
    if (small.length < 2) continue;
    const max = small.find((n) => COMMON_MAX.includes(n)) ?? Math.max(...small);
    const obtained = small.filter((n) => n !== max && n <= max).sort((a, b) => b - a)[0];
    if (obtained !== undefined) subjects.push({ name: subject[0], obtained, total: max });
  }
  const level = /higher\s+secondary|hssc|intermediate|part[-\s]?ii/i.test(text) ? 'inter'
    : /secondary\s+school|ssc|matric/i.test(text) ? 'matric' : 'unknown';
  return { is_marks_certificate: subjects.length > 0 || totalObtained !== null, level, total_obtained: totalObtained, total_max: totalMax, subjects };
}

// ---------- CV ----------
// Keywords that show interest or ability in each field
export const FIELD_KEYWORDS = {
  tech: ['python', 'java', 'javascript', 'html', 'css', 'programming', 'coding', 'software', 'web development', 'app development', 'computer', 'machine learning', 'artificial intelligence', 'data analysis', 'scratch', 'c++', 'sql', 'graphic design', 'ms office', 'typing'],
  engineering: ['robotics', 'electronics', 'circuit', 'arduino', 'mechanical', 'physics', 'autocad', 'cad', 'engineering', 'solar', 'drone', 'model making', 'science fair', 'repair', 'wiring'],
  medical: ['first aid', 'biology', 'hospital', 'clinic', 'health', 'red crescent', 'nursing', 'medical', 'anatomy', 'blood donation', 'chemistry', 'patient', 'pharmacy', 'cpr'],
  business: ['marketing', 'sales', 'business', 'accounting', 'finance', 'entrepreneur', 'leadership', 'debate', 'public speaking', 'event management', 'management', 'excel', 'communication', 'teamwork', 'freelanc'],
};

const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
const sectionAfter = (lines, re) => {
  const i = lines.findIndex((l) => re.test(l));
  if (i < 0) return [];
  const out = [];
  for (const l of lines.slice(i + 1)) {
    if (/^(education|skills|interests|hobbies|achievements|awards|experience|projects|references|languages|certificates|contact|objective)\b/i.test(l)) break;
    out.push(l.replace(/^[•\-*·●▪]\s*/, ''));
  }
  return out;
};

export function parseCvText(text) {
  const lower = text.toLowerCase();
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const field_signals = {};
  const found = new Set();
  for (const [field, words] of Object.entries(FIELD_KEYWORDS)) {
    const hits = words.filter((w) => lower.includes(w));
    hits.forEach((w) => found.add(titleCase(w)));
    field_signals[field] = Math.min(10, hits.length * 2);
  }
  const skillLines = sectionAfter(lines, /^skills\b/i).flatMap((l) => l.split(/[,|]/)).map((s) => s.trim()).filter((s) => s && s.length < 40);
  const seen = new Set();
  const skills = [...skillLines, ...found].filter((s) => {
    const k = s.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 15);
  const interests = sectionAfter(lines, /^(interests|hobbies)\b/i).flatMap((l) => l.split(/[,|]/)).map((s) => s.trim()).filter(Boolean).slice(0, 10);
  const achievements = [
    ...sectionAfter(lines, /^(achievements|awards|certificates)\b/i),
    ...lines.filter((l) => /(award|prize|position|winner|won|certificate|volunteer)/i.test(l)),
  ].filter((v, i, a) => v.length < 120 && a.indexOf(v) === i).slice(0, 10);
  const edu = lines.find((l) => /(fsc|ics|icom|f\.a|matric|intermediate|hssc|ssc|o level|a level)/i.test(l)) || null;
  return { is_cv: skills.length > 0 || achievements.length > 0, education: edu, skills, interests, achievements, field_signals };
}

// ---------- Old test results ----------
const TEST_NAMES = /(mdcat|ecat|nts|nat\b|etea|net\b|sat\b|gat\b|nust|fast|giki|lums|ibat|entry test|mock test|class test|monthly test|test)/i;

export function parseTestText(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const heading = lines.find((l) => TEST_NAMES.test(l));
  const year = (text.match(/\b(20\d{2})\b/) || [])[1] || null;
  const tests = [];
  for (const line of lines) {
    let m = line.match(/(\d{1,4}(?:\.\d+)?)\s*(?:\/|out of|of)\s*(\d{1,4})/i);
    if (!m) {
      const o = line.match(/obtained[^0-9]*(\d{1,4}(?:\.\d+)?)/i);
      const t = line.match(/total[^0-9]*(\d{1,4})/i);
      if (o && t) m = [null, o[1], t[1]];
    }
    if (!m) continue;
    const obtained = Number(m[1]);
    const total = Number(m[2]);
    if (!total || obtained > total) continue;
    const name = (line.match(TEST_NAMES) && line.replace(/[\d/:.]+.*$/, '').trim()) || heading || 'Test';
    tests.push({ test_name: name.slice(0, 60), test_date: year, obtained, total });
  }
  return { is_test_result: tests.length > 0, tests: tests.slice(0, 10) };
}
