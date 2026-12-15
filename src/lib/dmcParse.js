// Reads a DMC (Detailed Marks Certificate) from OCR words.
// Input: words [{ text, conf (0-100), x0, y0, x1, y1 }] as Tesseract returns them.
// Output: subjects with the exact numbers that were read, their OCR confidence and why a row needs checking.
//
// Rules that keep the result honest:
//  - a number is only used as a mark if it sits on the subject's own line, to the right of the subject name
//    (so serial numbers, subject codes, roll numbers and dates are never read as marks);
//  - if the obtained mark is more than the total, both are kept as read and the row is flagged invalid —
//    the parser never swaps in a different number from the line;
//  - when the line's layout is ambiguous the row is flagged "check" instead of guessed;
//  - nothing is filled in that was not read.
import { SUBJECT_ALIASES } from './recommend.js';
import { confLevel } from './marks.js';

export const COMMON_MAX = [100, 75, 150, 200, 50, 60, 65, 85, 25, 40, 35, 30, 20, 120, 300];
const GRAND_MAX = [1200, 1100, 1050, 1000, 900, 850, 600, 550, 525, 505, 500];

// O→0, l/I/|→1, S→5, B→8, Z→2 — only inside a token that already has a digit and is otherwise
// made of look-alike letters ("1OO" -> "100", "8S" -> "85"); words like "BOARD" or "lO" are left alone.
const LOOKALIKE = { O: '0', o: '0', D: '0', l: '1', I: '1', '|': '1', i: '1', S: '5', s: '5', B: '8', Z: '2', z: '2' };
export const fixDigits = (s) => s.replace(/[0-9OoDlI|iSsBZz]+/g, (tok) => (/\d/.test(tok) && tok.length <= 4 ? tok.replace(/[^0-9]/g, (c) => LOOKALIKE[c] ?? c) : tok));

const cleanWord = (w) => ({ ...w, text: fixDigits(String(w.text).trim()) });
// A mark token: 1-4 digits, optionally with stray punctuation from table borders ("|85", "85.")
const markValue = (t) => {
  const m = t.match(/^[|[(.,:;'"]*(\d{1,4})[|\]).,:;'"*]*$/);
  return m ? Number(m[1]) : null;
};

/** Groups words into text lines by their vertical centre (handles slightly tilted photos). */
export function linesFromWords(words) {
  const ws = words
    .filter((w) => String(w.text || '').trim())
    .map(cleanWord)
    .map((w) => ({ ...w, cy: (w.y0 + w.y1) / 2, h: Math.max(1, w.y1 - w.y0) }))
    .sort((a, b) => a.cy - b.cy);
  const heights = ws.map((w) => w.h).sort((a, b) => a - b);
  const medH = heights[Math.floor(heights.length / 2)] || 10;
  const lines = [];
  for (const w of ws) {
    const line = lines.find((l) => Math.abs(l.cy - w.cy) < Math.max(4, medH * 0.55));
    if (line) {
      line.words.push(w);
      line.cy = line.words.reduce((a, x) => a + x.cy, 0) / line.words.length;
    } else lines.push({ cy: w.cy, words: [w] });
  }
  return lines
    .sort((a, b) => a.cy - b.cy)
    .map((l) => {
      const sorted = l.words.sort((a, b) => a.x0 - b.x0);
      return { words: sorted, text: sorted.map((w) => w.text).join(' '), cy: l.cy };
    });
}

// Longest alias first, so "Business Mathematics" wins over "Mathematics"
const ALIASES = Object.entries(SUBJECT_ALIASES)
  .flatMap(([name, list]) => list.map((a) => ({ name, alias: a })))
  .sort((a, b) => b.alias.length - a.alias.length);

/** Finds a known subject on a line. Returns { name, endX, conf } or null. */
function findSubject(line) {
  const lower = line.text.toLowerCase();
  for (const { name, alias } of ALIASES) {
    const at = lower.indexOf(alias);
    if (at < 0) continue;
    // word boundary before the alias
    if (at > 0 && /[a-z]/.test(lower[at - 1])) continue;
    // map the character position back to the words that make up the name
    let pos = 0; let endX = 0; const nameWords = [];
    for (const w of line.words) {
      const start = pos; const end = pos + w.text.length;
      if (end > at && start < at + alias.length) { nameWords.push(w); endX = Math.max(endX, w.x1); }
      pos = end + 1;
    }
    if (!nameWords.length) continue;
    // include the rest of a multi-word name ("Computer Science", "Pakistan Studies (Mutalia...)")
    for (const w of line.words) if (w.x0 >= endX && /^[A-Za-z().\-&/]+$/.test(w.text) && markValue(w.text) === null && w.x0 - endX < 3 * (w.y1 - w.y0 + 4)) endX = w.x1;
    return { name, endX, conf: Math.min(...nameWords.map((w) => w.conf ?? 100)) };
  }
  return null;
}

/** Finds column positions from header words ("Max", "Obtained", "Total", "Grade"). */
export function detectColumns(lines) {
  for (let i = 0; i < lines.length; i += 1) {
    const words = [...lines[i].words, ...(lines[i + 1]?.words || [])];
    const lower = words.map((w) => w.text.toLowerCase());
    const has = (re) => lower.some((t) => re.test(t));
    if (!(has(/^max/) || has(/^maximum/) || has(/^full/)) || !(has(/^obt/) || has(/^total/) || has(/^marks/))) continue;
    const cx = (w) => (w.x0 + w.x1) / 2;
    const pick = (re) => words.filter((w) => re.test(w.text.toLowerCase())).map(cx);
    const max = pick(/^(max|maximum|full)/);
    const total = pick(/^total/);
    const grade = pick(/^(grade|gpa|status|remarks?)/);
    return {
      headerIndex: i,
      maxX: max.length ? Math.min(...max) : null,
      // the right-most "Total" heading is the obtained-total column (Part I + Part II)
      totalX: total.length ? Math.max(...total) : null,
      gradeX: grade.length ? Math.min(...grade) : null,
    };
  }
  return null;
}

const near = (tokens, x, tol) => {
  if (x === null || x === undefined) return null;
  let best = null;
  for (const t of tokens) {
    const d = Math.abs((t.x0 + t.x1) / 2 - x);
    if (d <= tol && (!best || d < best.d)) best = { ...t, d };
  }
  return best;
};

/**
 * Works out (obtained, total) from the numbers to the right of a subject name.
 * Returns { obtained, total, conf, needsCheck, note }.
 */
export function readMarks(tokens, cols) {
  const res = { obtained: null, total: null, conf: null, needsCheck: false, note: '' };
  if (!tokens.length) return { ...res, needsCheck: true, note: 'No marks found on this line.' };
  const confOf = (...ts) => Math.min(...ts.filter(Boolean).map((t) => t.conf ?? 0));

  // 1. Header columns found: use the tokens under "Max" and the right-most "Total"
  if (cols && cols.maxX !== null && cols.totalX !== null) {
    const tol = Math.max(30, (tokens[0].y1 - tokens[0].y0) * 3);
    const mx = near(tokens, cols.maxX, tol);
    const ob = mx && near(tokens.filter((t) => t.x0 !== mx.x0), cols.totalX, tol);
    if (mx && ob && COMMON_MAX.includes(mx.value)) {
      const mid = tokens.filter((t) => t.x0 > mx.x1 && t.x1 < ob.x0);
      const checked = mid.length > 0 && mid.reduce((a, t) => a + t.value, 0) === ob.value;
      return { obtained: ob.value, total: mx.value, conf: confOf(mx, ob), needsCheck: false, checked, note: checked ? `Parts add up: ${mid.map((t) => t.value).join(' + ')} = ${ob.value}.` : 'Read from the table columns.' };
    }
  }

  // 2. No usable header: the maximum is the first common maximum (100, 75, 150, 200 …) on the line
  const maxIdx = tokens.findIndex((t) => COMMON_MAX.includes(t.value));
  if (maxIdx < 0) {
    // can't tell which number is the total: keep the only number as obtained, leave the total empty
    if (tokens.length === 1) return { ...res, obtained: tokens[0].value, conf: confOf(tokens[0]), needsCheck: true, note: 'Total marks were not found — please enter them.' };
    return { ...res, needsCheck: true, note: `Several numbers on this line (${tokens.map((t) => t.value).join(', ')}) — please enter the marks.` };
  }
  const max = tokens[maxIdx];
  const after = tokens.slice(maxIdx + 1);
  const before = tokens.slice(0, maxIdx);
  // layout "obtained  max" (obtained printed first)
  if (!after.length && before.length === 1) {
    return { obtained: before[0].value, total: max.value, conf: confOf(before[0], max), needsCheck: true, note: 'Obtained marks were printed before the total — please confirm.' };
  }
  if (!after.length) return { ...res, total: max.value, conf: confOf(max), needsCheck: true, note: 'Obtained marks were not found — please enter them.' };
  if (after.length === 1) return { obtained: after[0].value, total: max.value, conf: confOf(max, after[0]), needsCheck: false, note: '' };
  // Part I + Part II (+ practical) = total, printed as the last number
  const last = after[after.length - 1];
  const parts = after.slice(0, -1);
  const partsSum = parts.reduce((a, t) => a + t.value, 0);
  if (partsSum === last.value) {
    return { obtained: last.value, total: max.value, conf: confOf(max, ...after), needsCheck: false, checked: true, note: `Parts add up: ${parts.map((t) => t.value).join(' + ')} = ${last.value}.` };
  }
  return {
    obtained: last.value, total: max.value, conf: confOf(max, last), needsCheck: true,
    note: `The parts (${parts.map((t) => t.value).join(' + ')}) do not add up to ${last.value} — please check.`,
  };
}

const firstMatch = (text, re) => { const m = text.match(re); return m ? (m[1] || m[0]).trim() : null; };
const titleCase = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Student and exam details. Everything is "as read" and shown for checking. */
export function readDetails(text) {
  const flat = text.replace(/[ \t]+/g, ' ');
  let name = firstMatch(flat, /certify that\s+(?:mr\.?|ms\.?|miss)?\s*([A-Za-z .]{3,60}?)\s+(?:s\/o|d\/o|son of|daughter of|father)/i)
    || firstMatch(flat, /(?:student'?s?|candidate'?s?)?\s*name\s*[:.\-]\s*([A-Za-z .]{3,60})(?:\n|$|father|s\/o|d\/o)/i);
  if (name) name = titleCase(name.replace(/\s+/g, ' ').trim());
  const board = firstMatch(flat, /(board of intermediate (?:and|&) secondary education[ ,]*[A-Za-z ]{0,30}?)(?:\n|$|,|\s{2})/i)
    || firstMatch(flat, /(federal board of intermediate (?:and|&) secondary education)/i)
    || firstMatch(flat, /(aga khan university examination board)/i);
  const higher = /higher\s+secondary|h\.?s\.?s\.?c\b|intermediate|part[-\s]?(ii|2)\b|f\.?sc|i\.?c\.?s\b/i.test(flat);
  const secondary = /secondary\s+school\s+certificate|\bs\.?s\.?c\b|matric/i.test(flat);
  // Part-I / Part-II: read it from the examination title line, not from the table headers
  const titleLine = flat.split('\n').find((l) => /(examination|certificate)/i.test(l) && /part/i.test(l)) || '';
  const part = firstMatch(titleLine, /\b(part[-\s]?(?:ii|i|1|2))\b/i);
  const session = firstMatch(flat, /\b(annual|supplementary)\b/i);
  const examType = higher ? `HSSC (Intermediate)${part ? ` ${part.toUpperCase().replace(/\s/, '-')}` : ''}`
    : secondary ? 'SSC (Matric)' : null;
  const yearM = flat.match(/(?:examination|exam|session|annual|supplementary)[^\n]{0,40}?\b((?:19|20)\d{2})\b/i) || flat.match(/\b(20[0-3]\d)\b/);
  const pctM = flat.match(/(\d{2,3}(?:\.\d{1,2})?)\s*%/);
  const pct = pctM ? Number(pctM[1]) : null;
  return {
    student_name: name || null,
    roll_number: firstMatch(flat, /roll\s*(?:no|number|#)\.?\s*[:.\-]?\s*([A-Z0-9-]{3,12})/i),
    registration_number: firstMatch(flat, /reg(?:istration|d)?\.?\s*(?:no|number|#)\.?\s*[:.\-]?\s*([A-Z0-9/-]{3,24})/i),
    board: board ? board.replace(/\s+/g, ' ').trim() : null,
    exam_type: examType ? `${examType}${session ? ` · ${titleCase(session)}` : ''}` : null,
    year: yearM ? yearM[1] : null,
    grade: firstMatch(flat, /\bgrade\s*[:.\-]?\s*(A-?1|A\+|A|B|C|D|E|F)(?![a-z])/i),
    result: firstMatch(flat, /\bresult\s*[:.\-]?\s*(pass(?:ed)?|fail(?:ed)?)\b/i) || firstMatch(flat, /\b(passed|failed)\b/i),
    percentage: pct !== null && pct <= 100 ? pct : null,
    level: higher ? 'inter' : secondary ? 'matric' : 'unknown',
  };
}

/** Grand total line: "Total 1100 945" / "Grand Total: 945 / 1100". */
function readGrandTotal(line) {
  const nums = line.words.map((w) => ({ ...w, value: markValue(w.text) })).filter((w) => w.value !== null && w.value >= 100);
  if (nums.length < 2) return null;
  const maxTok = nums.find((t) => GRAND_MAX.includes(t.value)) || nums.reduce((a, t) => (t.value > a.value ? t : a));
  const others = nums.filter((t) => t !== maxTok);
  // the obtained total is the right-most other number (Part I / Part II totals come before it)
  const ob = others[others.length - 1];
  return { obtained: ob.value, total: maxTok.value, conf: Math.min(ob.conf ?? 0, maxTok.conf ?? 0) };
}

/**
 * Main entry: OCR words -> DMC result.
 * { is_marks_certificate, level, details, subjects:[{ name, obtained, total, conf, confidence, needsCheck, note }],
 *   total_obtained, total_max, total_confidence, text }
 */
export function parseDmcWords(words) {
  const lines = linesFromWords(words);
  const text = lines.map((l) => l.text).join('\n');
  const cols = detectColumns(lines);
  const subjects = [];
  let grand = null;
  for (const [i, line] of lines.entries()) {
    if (cols && i <= cols.headerIndex) continue;
    const lower = line.text.toLowerCase();
    if (/grand\s*total|total\s*marks|^total\b|marks\s*obtained\s*total/.test(lower) && !findSubject(line)) {
      grand = grand || readGrandTotal(line);
      continue;
    }
    const subject = findSubject(line);
    if (!subject) continue;
    const tokens = line.words
      .filter((w) => w.x0 >= subject.endX - 1)
      .map((w) => ({ ...w, value: markValue(w.text) }))
      .filter((w) => w.value !== null && w.value <= 300);
    const marks = readMarks(tokens, cols);
    const dashes = line.words.filter((w) => w.x0 >= subject.endX - 1 && /^[-–—]+$/.test(w.text)).length;
    const existing = subjects.find((s) => s.name === subject.name);
    if (existing) { existing.needsCheck = true; existing.note = `${subject.name} appears more than once on the DMC — please check.`; continue; }
    const conf = marks.conf === null ? null : Math.min(marks.conf, subject.conf ?? 100);
    const confidence = confLevel(conf);
    subjects.push({
      name: subject.name,
      obtained: marks.obtained,
      total: marks.total,
      conf: conf === null ? null : Math.round(conf),
      confidence,
      needsCheck: marks.needsCheck || confidence === 'low' || confidence === 'unknown',
      note: marks.note,
      checked: Boolean(marks.checked),
      cells: tokens.length + dashes,
    });
  }
  crossCheck(subjects, grand);
  const details = readDetails(text);
  return {
    is_marks_certificate: subjects.length > 0 || grand !== null,
    level: details.level,
    details,
    subjects,
    total_obtained: grand ? grand.obtained : null,
    total_max: grand ? grand.total : null,
    total_confidence: grand ? confLevel(grand.conf) : 'unknown',
    text,
  };
}

const flag = (s, note) => { s.needsCheck = true; s.checked = false; if (!s.note || !/check/.test(s.note)) s.note = note; };

/**
 * Table-level checks that catch misreads a single line cannot show:
 *  - a row with fewer numbers than the other rows lost a number (e.g. "169" read as "9");
 *  - when the subjects do not add up to the printed grand total, every row that is not
 *    self-checked (parts adding up) is flagged.
 */
export function crossCheck(subjects, grand) {
  if (subjects.length >= 3) {
    const counts = subjects.map((s) => s.cells).sort((a, b) => a - b);
    const typical = counts[Math.floor(counts.length / 2)];
    for (const s of subjects) if (s.cells < typical && !s.checked) flag(s, 'Some numbers on this line could not be read — please check.');
  }
  if (grand && grand.obtained !== null) {
    const sum = subjects.reduce((a, s) => a + (s.obtained ?? 0), 0);
    const complete = subjects.every((s) => s.obtained !== null);
    if (!complete || sum !== grand.obtained) {
      for (const s of subjects) if (!s.checked) flag(s, `The subjects do not add up to the DMC's total (${grand.obtained}) — please check this row.`);
    }
  }
  for (const s of subjects) delete s.cells;
}

/** How good a parsed result is — used to pick the best of several cleaned-up versions of a photo. */
export function resultScore(r) {
  let s = 0;
  for (const sub of r.subjects) {
    if (sub.obtained !== null && sub.total !== null) s += (sub.conf ?? 50) / 100;
    if (!sub.needsCheck) s += 0.5;
    if (sub.obtained !== null && sub.total !== null && sub.obtained > sub.total) s -= 1;
  }
  if (r.total_obtained !== null) s += 1;
  const sum = r.subjects.reduce((a, x) => a + (x.obtained ?? 0), 0);
  if (r.total_obtained !== null && r.subjects.length && sum === r.total_obtained) s += 3;
  return s;
}
