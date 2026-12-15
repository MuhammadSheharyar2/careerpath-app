// Reads CV text (from the on-device OCR) into the CV builder's blocks.
// Rules: only text that is on the CV is used. Nothing is invented — a block that is not found stays empty
// and is reported in `missing`; anything read without a clear heading is reported in `uncertain`.

const HEADINGS = [
  ['summary', /^(professional summary|career summary|summary|profile|objective|career objective|about me)$/],
  ['contact', /^(contact|contact info|contact information|contact details|personal details|personal information)$/],
  ['education', /^(education|academics|academic background|academic qualifications?|qualifications?)$/],
  ['experience', /^(experience|work experience|professional experience|employment|employment history|internships?|volunteer experience|volunteering)$/],
  ['skills', /^(skills|technical skills|key skills|core skills|skills & abilities)$/],
  ['languages', /^(languages|language skills)$/],
  ['projects', /^(projects|academic projects|personal projects)$/],
  ['certifications', /^(certifications?|certificates|courses|training|licenses|courses & certifications)$/],
  ['achievements', /^(achievements|awards|honou?rs|accomplishments|awards & achievements)$/],
  ['interests', /^(interests|hobbies|interests & hobbies|hobbies & interests)$/],
  ['references', /^(references)$/],
];
export const CV_BLOCKS = ['personal', 'summary', 'education', 'experience', 'skills', 'languages', 'projects', 'certifications', 'achievements', 'interests'];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(\+?\d[\d\s-]{8,}\d)/;
const LINKEDIN = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[A-Za-z0-9/_-]+/i;
const DATES = /((?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2})\s*[-–—to]+\s*((?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+)?(?:(?:19|20)\d{2})|present|current|now)/i;
const BULLET = /^(?:[•●▪◦·*>]|[-–—](?=\s)|e(?=\s+[A-Z(])|[@©®]\s)\s*/;

/** Line with icon noise removed from the start ("@ Languages" → "Languages", "LJ] Projects" → "Projects"). */
const lettersKey = (l) => l.toLowerCase().replace(/[^a-z& ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(&\s*)+/, '');
function headingOf(line) {
  const key = lettersKey(line);
  if (!key || key.length > 40) return null;
  for (const [name, re] of HEADINGS) {
    if (re.test(key)) return name;
    // allow up to 3 junk letters in front (OCR of an icon), e.g. "wr interests"
    const m = key.match(/^([a-z]{1,3}) (.+)$/);
    if (m && re.test(m[2]) && !/\d/.test(line.replace(/^\W*/, '').slice(0, 2))) return name;
  }
  return null;
}
const isJunk = (l) => !/[A-Za-z]{3,}/.test(l) || (l.replace(/[^A-Za-z]/g, '').length < l.replace(/\s/g, '').length * 0.5 && !/\d{4}/.test(l));
let LOCATION = '';
const isContactLine = (l) => (LOCATION && l.includes(LOCATION) && l.length <= LOCATION.length + 6) || EMAIL.test(l) || LINKEDIN.test(l) || (PHONE.test(l) && l.replace(/[^\d]/g, '').length >= 10);

/** Grammar/format tidy that keeps every fact: spacing, capital first letter, sentence full stop. */
export function tidy(s, { sentence = false } = {}) {
  let t = String(s || '').replace(/\s+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/\(\s+/g, '(').replace(/\s*~\s*/g, ' – ').trim();
  t = t.replace(/\s+-\s+/g, ' – ').replace(/^[-–—\s]+/, '');
  if (t) t = t[0].toUpperCase() + t.slice(1);
  if (sentence && t && !/[.!?]$/.test(t)) t += '.';
  return t;
}
const fixDates = (d) => d.replace(/\s*[-–—]+\s*|\s+to\s+/i, ' – ').replace(/\b(present|current|now)\b/i, 'Present');

/** Joins wrapped lines back into items. Bullet = new item; "(…)", lowercase or a wrapped bullet line = same item. */
function items(lines) {
  const out = [];
  let prevBulleted = false;
  for (const raw of lines) {
    if (raw === '') { prevBulleted = false; out.push(null); continue; }
    const bulleted = BULLET.test(raw);
    const l = raw.replace(BULLET, '').trim();
    if (!l || isJunk(l)) continue;
    let last = out.length - 1;
    while (last >= 0 && out[last] === null) last -= 1;
    const prev = last >= 0 ? out[last] : null;
    const blankBefore = out.length && out[out.length - 1] === null;
    const cont = !bulleted && prev && (
      /^[(~–—-]|^[a-z]/.test(l)
      || (!blankBefore && /,$/.test(prev))
      || (!blankBefore && prevBulleted && !/[.)]$/.test(prev) && prev.length < 30 && l.split(' ').length <= 3)
    );
    if (cont) out[last] = `${prev} ${l}`;
    else out.push(l);
    prevBulleted = bulleted || (cont && prevBulleted);
  }
  return out.filter(Boolean).map((x) => tidy(x));
}

/** Education / experience entries: { title, detail, dates, description }. */
function entries(lines) {
  const out = [];
  let cur = null;
  for (const raw of lines) {
    if (!raw) continue;
    const l = raw.replace(BULLET, '').trim();
    if (!l || isJunk(l)) continue;
    const m = l.match(DATES);
    const text = m ? l.replace(m[0], '').replace(/\s{2,}/g, ' ').replace(/[|,–—-]\s*$/, '').trim() : l;
    const dates = m ? fixDates(`${m[1]} – ${m[2]}`) : '';
    if (text && dates) { cur = { title: tidy(text), detail: '', dates, description: '' }; out.push(cur); continue; }
    if (!text && dates) {
      if (cur && !cur.dates) cur.dates = dates; else { cur = { title: '', detail: '', dates, description: '' }; out.push(cur); }
      continue;
    }
    if (!cur || (cur.dates && !cur.description && /^[A-Z]/.test(text) && out.length && /^[A-Z][^.]*$/.test(text) && text.split(' ').length <= 8 && !cur.title.includes('—') && !cur.title.includes('–') && cur.detail)) {
      cur = { title: tidy(text), detail: '', dates: '', description: '' }; out.push(cur); continue;
    }
    if (!cur.dates && !cur.detail && cur.title) cur.detail = tidy(text);
    else cur.description = cur.description ? `${cur.description} ${text}` : text;
  }
  return out.map((e) => ({ ...e, description: e.description ? tidy(e.description, { sentence: true }) : '' }));
}

/** "Career Path (HCI Project) – Career Recommendation App" → { title, detail }. */
const project = (s) => {
  const m = s.match(/^([^(–—]+?)\s*([(–—].*)$/);
  return m ? { title: tidy(m[1]), detail: tidy(m[2]).replace(/^[–—]\s*/, '') } : { title: tidy(s), detail: '' };
};
const splitList = (arr) => arr.flatMap((x) => x.split(/\s*[,|]\s*(?![^()]*\))|\s{3,}/)).map((x) => tidy(x)).filter((x) => x && x.length <= 60 && /[A-Za-z]{2,}/.test(x));
const uniq = (arr) => arr.filter((v, i, a) => a.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);

export function parseCvDetails(text) {
  const lines = String(text || '').split('\n').map((l) => l.replace(/\s+$/, ''));
  const trimmed = lines.map((l) => l.trim());

  // ---- contact details (anywhere on the page)
  const all = trimmed.join('\n');
  const personal = {
    name: '', title: '',
    email: (all.match(EMAIL) || [''])[0],
    phone: '', location: '',
    linkedin: (all.match(LINKEDIN) || [''])[0],
  };
  for (const l of trimmed) {
    if (!personal.phone) { const m = l.replace(EMAIL, ' ').match(PHONE); if (m && m[1].replace(/\D/g, '').length >= 10) personal.phone = m[1].replace(/\s+/g, ' ').trim(); }
    if (!personal.location) { const m = l.match(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?),\s*(Pakistan|PK|[A-Z][a-z]+)\b/); if (m && !/university|college|school/i.test(l)) personal.location = `${m[1]}, ${m[2]}`; }
  }

  LOCATION = personal.location;

  // ---- name + job title: the two short lines right above a contact line ("Name / Title / email …")
  const nameRow = new Set();
  for (let i = 0; i < trimmed.length; i += 1) {
    if (!EMAIL.test(trimmed[i])) continue;
    const prev = [];
    for (let j = i - 1; j >= 0 && prev.length < 2; j -= 1) if (trimmed[j] && !isJunk(trimmed[j])) prev.push(j);
    if (prev.length < 2) continue;
    const [t, n] = [trimmed[prev[0]], trimmed[prev[1]]];
    if (/^[A-Z][a-zA-Z.'-]+(\s[A-Z][a-zA-Z.'-]+){1,3}$/.test(n) && !headingOf(n) && !/\d/.test(t) && t.split(/\s+/).length <= 7 && !headingOf(t)) {
      personal.name = n; personal.title = tidy(t); nameRow.add(prev[0]); nameRow.add(prev[1]); break;
    }
  }

  // ---- split into sections
  const sections = { _top: [] };
  const order = [];
  let cur = '_top';
  trimmed.forEach((l, i) => {
    if (nameRow.has(i)) { cur = '_top'; return; }
    const h = headingOf(l);
    if (h) { cur = h; if (!sections[h]) { sections[h] = []; order.push(h); } return; }
    if (isContactLine(l)) { if (cur !== 'summary') cur = cur === 'contact' ? 'contact' : '_afterContact'; sections[cur] = sections[cur] || []; return; }
    (sections[cur] = sections[cur] || []).push(l);
  });

  const uncertain = [];
  // a bullet list right after the contact details with no readable heading is almost always Skills (sidebar CVs)
  if (!sections.skills && sections._afterContact?.some((l) => BULLET.test(l) || /[A-Za-z]/.test(l))) {
    const block = sections._afterContact.filter((l) => !/^[A-Z][a-z]+,\s*[A-Z][a-z]+$/.test(l));
    if (items(block).length) { sections.skills = block; uncertain.push('skills'); }
  }

  const get = (k) => sections[k] || [];
  const summary = tidy(get('summary').filter((l) => l && !isJunk(l)).join(' '), { sentence: true });
  const education = entries(get('education'));
  const experience = entries(get('experience')).map((e) => {
    // "Role — Organisation" → title = role, detail = organisation
    const m = !e.detail && e.title.match(/^(.+?)\s+[—–]\s+(.+)$/);
    return m ? { ...e, title: m[1], detail: m[2] } : e;
  });
  const skills = uniq(splitList(items(get('skills'))));
  const languages = uniq(splitList(items(get('languages'))));
  const projects = items(get('projects')).map(project);
  const certifications = items(get('certifications'));
  const achievements = items(get('achievements')).map((a) => tidy(a, { sentence: true }));
  const interests = uniq(splitList(get('interests').filter((l) => !isJunk(l) && /[A-Za-z]{3,}/.test(l)).map((l) => l.replace(BULLET, ''))));

  const details = { personal, summary, education, experience, projects, languages, certifications };
  const found = {
    personal: Object.values(personal).some(Boolean), summary: Boolean(summary), education: education.length > 0,
    experience: experience.length > 0, skills: skills.length > 0, languages: languages.length > 0, projects: projects.length > 0,
    certifications: certifications.length > 0, achievements: achievements.length > 0, interests: interests.length > 0,
  };
  const missing = CV_BLOCKS.filter((b) => !found[b]);
  for (const k of ['name', 'email', 'phone']) if (!personal[k]) uncertain.push(`personal.${k}`);
  education.forEach((e, i) => { if (!e.dates) uncertain.push(`education.${i}.dates`); });
  return { details, skills, interests, achievements, missing, uncertain, headings: order };
}

/** One line per education entry, for the older `education` text column (used in scoring). */
export const educationText = (list) => (list || []).filter((e) => e.title || e.detail)
  .map((e) => [e.title, e.detail].filter(Boolean).join(', ') + (e.dates ? ` (${e.dates})` : '')).join('; ');
