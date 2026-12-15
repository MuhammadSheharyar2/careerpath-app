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

const UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
/**
 * "One Hundred Forty-Six" -> 146, "One Thousand Ninety" -> 1090. Returns null unless every word is a
 * number word (OCR noise is never guessed into a number).
 */
export function wordsToNumber(text) {
  const ws = String(text).toLowerCase().replace(/[-–]/g, ' ').replace(/\band\b/g, ' ').split(/\s+/).filter(Boolean);
  if (!ws.length) return null;
  let total = 0; let cur = 0;
  for (const w of ws) {
    if (w in UNITS) cur += UNITS[w];
    else if (w in TENS) cur += TENS[w];
    else if (w === 'hundred') cur = (cur || 1) * 100;
    else if (w === 'thousand') { total += (cur || 1) * 1000; cur = 0; } else return null;
  }
  return total + cur;
}

/** The marks written in words at the end of a line (the "In Words" column), if it reads as a number. */
function marksInWords(line, afterX) {
  const ws = line.words.filter((w) => w.x0 > afterX && /^[A-Za-z-]+$/.test(w.text));
  // longest run of number words at the end of the line
  for (let i = 0; i < ws.length; i += 1) {
    const n = wordsToNumber(ws.slice(i).map((w) => w.text).join(' '));
    if (n !== null) return { value: n, conf: Math.min(...ws.slice(i).map((w) => w.conf ?? 0)) };
  }
  return null;
}

const NOT_A_SUBJECT = /^(s\.?\s?no|sr|serial|subjects?|theory|practical|total|grand|marks|obtained|max|maximum|in|words?|grade|result|status|remarks?|part|roll|registration|enrol|date|session|certified|checked|print|note|percentage|division)$/i;
/**
 * A marks row whose subject is not in our list (e.g. "Tarjama-tul-Quran", "Health & Physical Education").
 * Only inside the marks table (after a recognised subject row) and only with at least two marks, so
 * headings, dates and roll numbers are not turned into subjects. These rows are always flagged.
 */
function unknownSubject(line, subjects) {
  if (!subjects.some((x) => x.obtained !== null)) return null;
  const nameWords = [];
  for (const w of line.words) {
    if (markValue(w.text) !== null || /^[-–—|]+$/.test(w.text)) break;
    nameWords.push(w);
  }
  const name = nameWords.map((w) => w.text).join(' ').replace(/[^A-Za-z&().\- ]/g, '').replace(/\s+/g, ' ').trim();
  const numbers = line.words.filter((w) => markValue(w.text) !== null);
  if (name.replace(/[^A-Za-z]/g, '').length < 4 || numbers.length < 2 || NOT_A_SUBJECT.test(nameWords[0].text.replace(/[^A-Za-z.]/g, ''))) return null;
  return { name: titleCase(name), endX: Math.max(...nameWords.map((w) => w.x1)), conf: Math.min(...nameWords.map((w) => w.conf ?? 100)), unknown: true };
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

  // 2. Multi-column layouts (e.g. 9th/10th theory + practical): the last number is the obtained total and the
  //    numbers just before it are its parts. The column right before those parts is the subject's total
  //    marks when it is at least the obtained total. Example: 75 75 150 | 75 75 | 150  ->  150 / 150.
  if (tokens.length >= 4) {
    const v = tokens.map((t) => t.value);
    const last = v.length - 1;
    for (let k = last - 2; k >= 0; k -= 1) {
      const parts = v.slice(k + 1, last);
      const partsSum = parts.reduce((a, x) => a + x, 0);
      if (partsSum !== v[last] || v[k] < v[last] || !COMMON_MAX.includes(v[k])) continue;
      const maxParts = v.slice(0, k);
      const maxOk = !maxParts.length || maxParts.reduce((a, x) => a + x, 0) === v[k];
      return {
        obtained: v[last], total: v[k], conf: confOf(tokens[k], ...tokens.slice(k + 1)), checked: true,
        needsCheck: !maxOk,
        note: maxOk ? `Parts add up: ${parts.join(' + ')} = ${v[last]} out of ${v[k]}.`
          : `Obtained marks add up (${parts.join(' + ')} = ${v[last]}), but please confirm the total marks (${v[k]}).`,
      };
    }
  }

  // 3. No usable header: the maximum is the first common maximum (100, 75, 150, 200 …) on the line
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
function titleCase(s) { return s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()); }

// Examination boards of Pakistan, recognised from the board line of a DMC
const BOARD_CITIES = ['Peshawar', 'Mardan', 'Abbottabad', 'Swat', 'Malakand', 'Kohat', 'Bannu', 'Dera Ismail Khan', 'D.I. Khan', 'Lahore', 'Rawalpindi', 'Faisalabad', 'Multan', 'Gujranwala', 'Sargodha', 'Bahawalpur', 'Sahiwal', 'Dera Ghazi Khan', 'D.G. Khan', 'Hyderabad', 'Sukkur', 'Larkana', 'Mirpurkhas', 'Shaheed Benazirabad', 'Quetta', 'Turbat', 'Zhob', 'Mirpur', 'Gilgit'];
export function readBoard(text) {
  const flat = text.replace(/[ \t]+/g, ' ');
  if (/federal\s+board|\bf\.?\s?b\.?\s?i\.?\s?s\.?\s?e\b/i.test(flat)) return 'Federal Board (FBISE), Islamabad';
  if (/aga\s+khan\s+university\s+examination/i.test(flat)) return 'Aga Khan University Examination Board';
  if (/board\s+of\s+secondary\s+education[, ]+karachi/i.test(flat)) return 'Board of Secondary Education Karachi';
  if (/board\s+of\s+intermediate\s+education[, ]+karachi/i.test(flat)) return 'Board of Intermediate Education Karachi';
  // only look at lines that name a board, so a student's address or college city is not taken as the board
  const boardLines = flat.split('\n').filter((l) => /board|b\.?i\.?s\.?e/i.test(l)).join(' ');
  const city = BOARD_CITIES.find((c) => new RegExp(`\\b${c.replace(/\./g, '\\.?').replace(/ /g, '\\s*')}\\b`, 'i').test(boardLines));
  return city ? `BISE ${city.replace('D.I. Khan', 'Dera Ismail Khan').replace('D.G. Khan', 'Dera Ghazi Khan')}` : null;
}

/** Student and exam details. Everything is "as read" and shown for checking. */
export function readDetails(text) {
  const flat = text.replace(/[ \t]+/g, ' ');
  let name = firstMatch(flat, /certif(?:y|ied)\s+that\s+(?:mr\.?|ms\.?|miss)?\s*([A-Z][A-Za-z .]{2,60}?)\s*(?:\n|s\/o|d\/o|son|daughter|father)/i)
    || firstMatch(flat, /(?:student'?s?|candidate'?s?)?\s*name\s*[:.\-]\s*([A-Za-z .]{3,60})(?:\n|$|father|s\/o|d\/o)/i);
  if (name) name = titleCase(name.replace(/\s+/g, ' ').trim());
  const board = firstMatch(flat, /(board of intermediate (?:and|&) secondary education[ ,]*[A-Za-z ]{0,30}?)(?:\n|$|,|\s{2})/i)
    || firstMatch(flat, /(federal board of intermediate (?:and|&) secondary education)/i)
    || firstMatch(flat, /(aga khan university examination board)/i);
  // the board's own name ("Board of Intermediate & Secondary Education") says nothing about the exam level
  const exam = flat.replace(/board\s+of\s+intermediate\s+(?:and|&)\s+secondary\s+education/gi, '');
  const higher = /higher\s+secondary|h\.?s\.?s\.?c\b|intermediate|part[-\s]?(ii|2)\b|\bf\.?sc\b|\bi\.?c\.?s\b|\bi\.?\s?com\b/i.test(exam);
  const secondary = /secondary\s+school\s+certificate|\bs\.?s\.?c\b|matric/i.test(exam);
  // Part-I / Part-II: read it from the examination title line, not from the table headers
  const titleLine = flat.split('\n').find((l) => /(examination|certificate)/i.test(l) && /part/i.test(l)) || '';
  // "Part I & II" / "Part I and II" is the full certificate, not one part
  const part = /part[-\s]?(?:i|1|l)\s*(?:&|and|\+|,)\s*(?:part[-\s]?)?(?:ii|il|li|ll|11|2)\b/i.test(titleLine) ? null : firstMatch(titleLine, /\b(part[-\s]?(?:ii|i|1|2))\b/i);
  const session = firstMatch(flat, /\b(annual|supplementary)\b/i);
  const examType = higher ? `HSSC (Intermediate)${part ? ` ${part.toUpperCase().replace(/\s/, '-')}` : ''}`
    : secondary ? 'SSC (Matric)' : null;
  const yearM = flat.match(/(?:examination|exam|session|annual|supplementary)[^\n]{0,40}?\b((?:19|20)\d{2})\b/i) || flat.match(/\b(20[0-3]\d)\b/);
  const pctM = flat.match(/(\d{2,3}(?:\.\d{1,2})?)\s*%/);
  const pct = pctM ? Number(pctM[1]) : null;
  return {
    student_name: name || null,
    roll_number: firstMatch(flat, /roll\s*(?:no|number|#)\.?\s*[:.\-]?\s*([A-Z0-9-]{3,12})/i),
    registration_number: firstMatch(flat, /(?:reg(?:istration|d)?|enrol?l?ment)\.?\s*(?:no|number|#)\.?\s*[:.\-]?\s*([A-Z0-9/-]{3,24})/i),
    board: readBoard(text) || (board ? board.replace(/\s+/g, ' ').trim() : null),
    father_name: (() => {
      const f = firstMatch(flat, /father'?s?\s*name\s*[:.\-]?\s*(?:mr\.?\s*)?([A-Za-z][A-Za-z .]{2,50}?)\s*(?:\n|$|roll|reg|date|d\.?o\.?b|institution|\s{2})/i)
        || firstMatch(flat, /\b(?:s\/o|d\/o|son\s+of|daughter\s+of)\s+(?:mr\.?\s*)?([A-Za-z][A-Za-z .]{2,50}?)\s*(?:\n|$|,|roll|reg|has|\s{2})/i);
      return f ? titleCase(f.replace(/\s+/g, ' ').trim()) : null;
    })(),
    group: (() => {
      const g = firstMatch(flat, /\b(pre[-\s]?medical|pre[-\s]?engineering|humanities|general\s+science|computer\s+science\s+group|i\.?\s?com|commerce|i\.?c\.?s|arts|science)\s+group\b/i)
        || firstMatch(flat, /\bgroup\s*[:.\-]\s*([A-Za-z .-]{3,25}?)(?:\n|$|\s{2}|roll|reg)/i)
        || firstMatch(flat, /\((pre[-\s]?medical|pre[-\s]?engineering|humanities|general\s+science)\)/i);
      return g ? titleCase(g.trim()) : null;
    })(),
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
  const val = (t) => markValue(t) ?? (t.match(/^(\d{3,4})\s*[-–]\s*[A-F][+1]?\d?$/i) ? Number(t.match(/^(\d{3,4})/)[1]) : null);
  const nums = line.words.map((w) => ({ ...w, value: val(w.text) })).filter((w) => w.value !== null && w.value >= 100);
  if (nums.length < 2) return null;
  const maxTok = nums.find((t) => GRAND_MAX.includes(t.value)) || nums.reduce((a, t) => (t.value > a.value ? t : a));
  const others = nums.filter((t) => t !== maxTok);
  // the obtained total is the right-most other number (Part I / Part II totals come before it)
  const ob = others[others.length - 1];
  const grade = (ob.text.match(/[-–]\s*(A-?1|A\+|[A-F])\b/i) || [])[1] || null;
  return { obtained: ob.value, total: maxTok.value, conf: Math.min(ob.conf ?? 0, maxTok.conf ?? 0), grade: grade && grade.toUpperCase() };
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
    const subject = findSubject(line) || unknownSubject(line, subjects);
    if (!subject) continue;
    const tokens = line.words
      .filter((w) => w.x0 >= subject.endX - 1)
      .map((w) => ({ ...w, value: markValue(w.text) }))
      .filter((w) => w.value !== null && w.value <= 300);
    // a subject word with no marks above the marks table is a heading ("Khyber Pakhtunkhwa, Pakistan")
    if (!tokens.length && !subjects.some((s) => s.obtained !== null)) continue;
    const marks = readMarks(tokens, cols);
    // the "In Words" column is a second, independent reading of the obtained total
    const inWords = tokens.length ? marksInWords(line, tokens[tokens.length - 1].x1) : null;
    if (inWords && marks.obtained !== null) {
      if (inWords.value === marks.obtained) {
        marks.note = `${marks.note ? `${marks.note} ` : ''}Matches the marks written in words.`;
        marks.wordsOk = true;
      } else if (inWords.value <= 300) {
        marks.needsCheck = true; marks.checked = false;
        marks.note = `The number (${marks.obtained}) and the marks in words (${inWords.value}) do not match — please check.`;
      }
    }
    const dashes = line.words.filter((w) => w.x0 >= subject.endX - 1 && /^[-–—]+$/.test(w.text)).length;
    const existing = subjects.find((s) => s.name === subject.name);
    if (existing && existing.obtained === null && marks.obtained !== null) subjects.splice(subjects.indexOf(existing), 1);
    else if (existing) { existing.needsCheck = true; existing.note = `${subject.name} appears more than once on the DMC — please check.`; continue; }
    if (subject.unknown) {
      marks.needsCheck = true; marks.checked = false;
      marks.note = `"${subject.name}" is not a subject we recognise — check the name (or choose the right subject) before using it.`;
    }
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
      wordsOk: Boolean(marks.wordsOk),
      ...(subject.unknown ? { unknown: true } : {}),
      cells: tokens.length + dashes,
    });
  }
  crossCheck(subjects, grand);
  // a subject name we do not recognise always needs the student's check, even when the table adds up
  for (const x of subjects) if (x.unknown) x.needsCheck = true;
  // Noise from the photo's edges: when the recognised subjects already add up exactly to the printed total,
  // an unrecognised row with no readable total cannot be part of the table, so it is dropped (nothing is guessed).
  if (grand && subjects.some((x) => x.unknown)) {
    const known = subjects.filter((x) => !x.unknown);
    const sum = known.reduce((a, x) => a + (Number.isFinite(x.obtained) ? x.obtained : NaN), 0);
    if (known.length >= 4 && sum === grand.obtained) {
      for (let i = subjects.length - 1; i >= 0; i -= 1) if (subjects[i].unknown && !Number.isFinite(subjects[i].total)) subjects.splice(i, 1);
    }
  }
  const details = readDetails(text);
  if (!details.grade && grand?.grade) details.grade = grand.grade;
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
  // Both printed grand totals (obtained and maximum) equal the sums of the rows: the table is consistent,
  // so a row flagged only for a missing cell or an unconfirmed maximum is cleared (low OCR confidence is not).
  if (grand && grand.obtained !== null && grand.total !== null && subjects.length >= 3
    && subjects.every((s) => s.obtained !== null && s.total !== null && s.obtained <= s.total)
    && subjects.reduce((a, s) => a + s.obtained, 0) === grand.obtained
    && subjects.reduce((a, s) => a + s.total, 0) === grand.total) {
    for (const s of subjects) {
      if (s.needsCheck && s.confidence !== 'low' && !/do not match/.test(s.note)) {
        s.needsCheck = false;
        s.note = `Matches the DMC's totals (${grand.obtained} / ${grand.total}).`;
      }
    }
  }
  for (const s of subjects) { delete s.cells; delete s.wordsOk; }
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
