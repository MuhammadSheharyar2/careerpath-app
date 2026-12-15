// Marks validation shared by the DMC scanner review screen, the academic record form and the tests.
// Rules (kept in step with the database trigger in supabase/migration-005-marks-integrity.sql):
//  - obtained >= 0, total > 0, obtained <= total
//  - an empty mark is "missing", never zero (typing 0 is an explicit zero)
//  - a subject name may appear only once per level
//  - percentages use only valid rows; invalid, missing and unconfirmed rows are left out and listed

const num = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

export const normName = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Checks one row. Returns { status: 'valid'|'invalid'|'missing'|'incomplete', errors: [] } */
export function checkRow(row) {
  const errors = [];
  const o = num(row.obtained);
  const t = num(row.total);
  if (!String(row.name || '').trim()) errors.push('Subject name is empty.');
  if (Number.isNaN(o)) errors.push('Obtained marks must be a number.');
  if (Number.isNaN(t)) errors.push('Total marks must be a number.');
  if (t !== null && !Number.isNaN(t) && t <= 0) errors.push('Total marks must be more than 0.');
  if (o !== null && !Number.isNaN(o) && o < 0) errors.push('Obtained marks cannot be negative.');
  if (o !== null && t !== null && !Number.isNaN(o) && !Number.isNaN(t) && t > 0 && o > t) {
    errors.push(`Obtained marks (${o}) are more than total marks (${t}).`);
  }
  if (errors.length) return { status: 'invalid', errors };
  if (t === null) return { status: 'incomplete', errors: ['Total marks are missing.'] };
  if (o === null) return { status: 'missing', errors: ['Obtained marks are missing.'] };
  return { status: 'valid', errors: [] };
}

/** Adds status/errors to each row and flags duplicates (2nd and later rows with the same name). */
export function validateRows(rows) {
  const seen = new Map();
  return rows.map((r) => {
    const res = checkRow(r);
    const key = `${r.level || ''}|${normName(r.name)}`;
    if (normName(r.name) && seen.has(key)) {
      return { ...r, status: 'invalid', errors: [...res.errors, `${r.name} is listed twice.`] };
    }
    seen.set(key, true);
    return { ...r, ...res };
  });
}

/**
 * Totals from validated rows. A row counts only when it is valid and (if it needs confirmation) confirmed.
 * Returns { obtained, total, percent, used, excluded: [{ name, reason }] }
 */
export function summarize(rows, { requireConfirmed = false } = {}) {
  const checked = validateRows(rows);
  let obtained = 0; let total = 0; let used = 0;
  const excluded = [];
  for (const r of checked) {
    if (r.status !== 'valid') { excluded.push({ name: r.name || 'Unnamed row', reason: r.errors[0] }); continue; }
    if (requireConfirmed && r.needsCheck && !r.verified) { excluded.push({ name: r.name, reason: 'Not confirmed yet.' }); continue; }
    obtained += Number(r.obtained);
    total += Number(r.total);
    used += 1;
  }
  return { obtained, total, used, percent: percentOf(obtained, total), excluded, rows: checked };
}

/** (obtained / total) x 100, 2 decimals; null when it cannot be worked out. */
export function percentOf(obtained, total) {
  const o = num(obtained); const t = num(total);
  if (o === null || t === null || Number.isNaN(o) || Number.isNaN(t) || t <= 0 || o < 0 || o > t) return null;
  return Math.round((o / t) * 10000) / 100;
}

/** Compares the subjects' sum with the totals printed on the document. Returns a message or null. */
export function documentMismatch(sum, docObtained, docTotal) {
  const notes = [];
  if (docObtained !== null && docObtained !== undefined && sum.used && sum.obtained !== Number(docObtained)) {
    notes.push(`The subjects add up to ${sum.obtained}, but the DMC's total says ${docObtained}.`);
  }
  if (docTotal !== null && docTotal !== undefined && sum.used && sum.total !== Number(docTotal)) {
    notes.push(`The subjects' total marks add up to ${sum.total}, but the DMC says ${docTotal}.`);
  }
  return notes.length ? `${notes.join(' ')} A subject may be missing or misread.` : null;
}

/** Confidence level from an OCR confidence value (0-100). null/undefined -> 'unknown'. */
export function confLevel(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'unknown';
  if (value >= 85) return 'high';
  if (value >= 65) return 'medium';
  return 'low';
}
