// Normalised search: "FAST", "fast-nuces", "FAST NUCES" and
// "National University of Computer and Emerging Sciences" all find the same university.

export const normalize = (s = '') =>
  String(s)
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[–—-]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b(the|of|for)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const compact = (s) => normalize(s).replace(/ /g, '');

// Every name a university can be found by
export const searchKeys = (u) => [u.short_name, u.name, u.city, ...(u.aliases || [])].filter(Boolean);

/** True when the query matches the university by name, short name, alias or city. */
export function matchesUniversity(u, query) {
  const q = normalize(query);
  if (!q) return true;
  const keys = searchKeys(u);
  const qc = q.replace(/ /g, '');
  // 1) whole query (spaces/dashes ignored) inside any name: "fastnuces" ⊂ "fastnuces"
  if (keys.some((k) => compact(k).includes(qc))) return true;
  // 2) every word of the query appears in some name: "nuces peshawar"
  const words = q.split(' ');
  const hay = keys.map(normalize).join(' | ');
  return words.every((w) => hay.includes(w));
}

/** Higher = better match (exact short name / alias first). */
export function searchRank(u, query) {
  const qc = compact(query);
  if (!qc) return 0;
  const keys = [u.short_name, ...(u.aliases || [])].map(compact);
  if (keys.includes(qc)) return 3;
  if (keys.some((k) => k.startsWith(qc))) return 2;
  return 1;
}
