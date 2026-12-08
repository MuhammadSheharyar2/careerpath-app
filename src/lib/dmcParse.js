// Turns OCR text from a DMC photo into subjects and totals (used when the AI isn't set up)
import { SUBJECT_ALIASES } from './recommend.js';

const COMMON_MAX = [100, 75, 150, 200, 50, 60, 65, 85, 25];
const GRAND_MAX = [1100, 1200, 1050, 1000, 550, 600, 525, 505, 850];

export function parseOcrText(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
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

