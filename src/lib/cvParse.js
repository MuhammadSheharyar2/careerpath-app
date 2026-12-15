// Reads CV text (from the on-device OCR) into the CV builder's blocks.
// Rules: only text that is on the CV is used. Nothing is invented — a block that is not found stays empty
// and is reported in `missing`; anything read without a clear heading is reported in `uncertain`.

const HEADINGS = [
  ['summary', /^(professional summary|career summary|summary|profile|objective|career objective|about me)$/],
  ['contact', /^(contact|contact info|contact information|contact details|personal details|personal information|personal info)$/],
  ['education', /^(education|education and training|education & training|academics|academic background|academic qualifications?|qualifications?)$/],
  ['experience', /^(experience|work experience|professional experience|employment|employment history|work history|internships?|volunteer experience|volunteer work|volunteering)$/],
  ['skills', /^(skills|technical skills|key skills|core skills|soft skills|skills & abilities|personal skills|digital skills|job related skills|computer skills)$/],
  ['languages', /^(languages|language skills|mother tongue s?|other language s?)$/],
  ['projects', /^(projects|academic projects|personal projects)$/],
  ['certifications', /^(certifications?|certificates|courses|training|licenses|courses & certifications)$/],
  ['achievements', /^(achievements|awards|honou?rs|honou?rs and awards|accomplishments|awards & achievements|publications)$/],
  ['interests', /^(interests|hobbies|interests & hobbies|hobbies & interests)$/],
  ['references', /^(references)$/],
];
// Soft skills (everything else in a Skills section counts as technical / job skills)
const SOFT = ['communication', 'teamwork', 'team work', 'team player', 'collaboration', 'leadership', 'problem solving', 'problem-solving',
  'critical thinking', 'time management', 'adaptability', 'flexibility', 'creativity', 'public speaking', 'presentation', 'negotiation',
  'interpersonal', 'decision making', 'decision-making', 'attention to detail', 'work ethic', 'conflict resolution', 'customer service',
  'emotional intelligence', 'self-motivated', 'self motivated', 'organisational', 'organizational', 'multitasking', 'multi-tasking',
  'stakeholder management', 'mentoring', 'coaching', 'empathy', 'patience', 'punctual', 'hardworking', 'hard working', 'responsibility', 'reliability',
  'active listening', 'listening', 'writing skills', 'analytical thinking', 'management skills'];
export const isSoftSkill = (skill) => { const k = ` ${skill.toLowerCase()} `; return SOFT.some((w) => k.includes(w)); };

// Tools and technologies looked for in the whole CV only when it has no Skills section (shown as "please check")
const TECH_TERMS = ['Python', 'Java', 'JavaScript', 'TypeScript', 'C++', 'C#', 'PHP', 'SQL', 'MySQL', 'PostgreSQL', 'MongoDB', 'HTML', 'CSS',
  'React', 'Angular', 'Vue', 'Node.js', 'Django', 'Flask', 'Laravel', 'Git', 'Docker', 'Linux', 'AWS', 'Azure', 'Excel', 'Power BI', 'Tableau',
  'MS Office', 'AutoCAD', 'MATLAB', 'Photoshop', 'Illustrator', 'Figma', 'Canva', 'WordPress', 'Flutter', 'Kotlin', 'Swift', 'Android',
  'Machine Learning', 'Data Analysis', 'CCNA', 'Networking', 'Arduino', 'SPSS', 'QuickBooks', 'SAP', 'Salesforce'];

export const CV_BLOCKS = ['personal', 'summary', 'education', 'experience', 'skills', 'languages', 'projects', 'certifications', 'achievements', 'interests'];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(\+?\d[\d\s-]{8,}\d)/;
const LINKEDIN = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[A-Za-z0-9/_-]+/i;
const MON = '(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?\\s+|(?:\\d{1,2}\\/){1,2})?';
const DATES = new RegExp(`(${MON}(?:19|20)\\d{2})\\s*(?:[-–—]+|to)\\s*(${MON}(?:19|20)\\d{2}|present|current|now|ongoing)`, 'i');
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
const isJunk = (l) => !DATES.test(l) && (!/[A-Za-z]{3,}/.test(l) || (l.replace(/[^A-Za-z]/g, '').length < l.replace(/\s/g, '').length * 0.5 && !/\d{4}/.test(l)));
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
  const nextLine = (i) => { for (let j = i + 1; j < lines.length; j += 1) if (lines[j] && lines[j].trim() && !isJunk(lines[j])) return lines[j].trim(); return ''; };
  for (const [idx, raw] of lines.entries()) {
    if (!raw) continue;
    const bulleted = BULLET.test(raw);
    const l = raw.replace(BULLET, '').trim();
    if (!l || isJunk(l)) continue;
    if (bulleted && cur) { cur.description = cur.description ? `${cur.description} ${l}` : l; cur.bulletDesc = true; continue; }
    // a title line whose dates come on the next line ("FSc – College" / "2018 – 2020") starts a new entry
    const nx = nextLine(idx);
    if (cur?.dates && !DATES.test(l) && !/[.!?]$/.test(l) && l.split(/\s+/).length <= 12 && DATES.test(nx) && (!nx.replace(DATES, '').trim() || /\|/.test(nx))) {
      cur = { title: tidy(l), detail: '', dates: '', description: '' }; out.push(cur); continue;
    }
    if (!bulleted && cur?.bulletDesc && !DATES.test(l)) { cur = { title: tidy(l), detail: '', dates: '', description: '' }; out.push(cur); continue; }
    const m = l.match(DATES);
    const text = m ? l.replace(m[0], '').replace(/\s{2,}/g, ' ').replace(/[|,–—-]\s*$/, '').trim() : l;
    const dates = m ? fixDates(`${m[1]} – ${m[2]}`) : '';
    // "Islamabad, Pakistan | Jan 2024 – Present" under "Role – Company": dates (and place) of the entry above
    if (text && dates && cur && !cur.dates && !cur.description && (/\|/.test(l) || text.split(/\s+/).length <= 4)) {
      cur.dates = dates;
      const extra = text.split('|').map((x) => x.trim()).filter(Boolean).join(' · ');
      if (extra) cur.place = extra;
      continue;
    }
    if (text && dates) { cur = { title: tidy(text), detail: '', dates, description: '' }; out.push(cur); continue; }
    if (!text && dates) {
      if (cur && !cur.dates) cur.dates = dates; else { cur = { title: '', detail: '', dates, description: '' }; out.push(cur); }
      continue;
    }
    if (!cur || (cur.dates && !cur.description && /^[A-Z]/.test(text) && out.length && /^[A-Z][^.]*$/.test(text) && text.split(' ').length <= 8 && !cur.title.includes('—') && !cur.title.includes('–') && cur.detail)) {
      cur = { title: tidy(text), detail: '', dates: '', description: '' }; out.push(cur); continue;
    }
    // a short plain line under a title that has no organisation yet (\"Role – Company\" already has one) is the organisation
    if (!cur.detail && !cur.description && cur.title && (!cur.dates || (!/\s[—–]\s/.test(cur.title) && text.split(/\s+/).length <= 6 && !/[.!?]$/.test(text)))) cur.detail = tidy(text);
    else cur.description = cur.description ? `${cur.description} ${text}` : text;
  }
  return out.map(({ place, bulletDesc, ...e }) => ({
    ...e,
    // the place / CGPA line goes with the details, so nothing on the CV is lost
    detail: place ? [e.detail, place].filter(Boolean).join(' · ') : e.detail,
    description: e.description ? tidy(e.description, { sentence: true }) : '',
  }));
}

/** "Career Path (HCI Project) – Career Recommendation App" → { title, detail }. */
const project = (s) => {
  const m = s.match(/^([^(–—]+?)\s*([(–—].*)$/);
  return m ? { title: tidy(m[1]), detail: tidy(m[2]).replace(/^[–—]\s*/, '') } : { title: tidy(s), detail: '' };
};
const splitList = (arr) => arr.flatMap((x) => x.split(/\s*[,|]\s*(?![^()]*\))|\s{3,}|\s+[•·▪]\s+/)).map((x) => tidy(x)).filter((x) => x && x.length <= 60 && /[A-Za-z]{2,}/.test(x));
const uniq = (arr) => arr.filter((v, i, a) => a.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i);

// Template instructions that are not the person's information (Europass and similar templates)
const PLACEHOLDER = /\breplace with\b|\benter (?:level|nationality|your)\b|\bstate e-?mail\b|©\s*european union|europass\.cedefop|^page \d+\s*\/\s*\d+$|\blevels: a1\/a2\b|common european framework|^(?:understanding|speaking|writing|listening|reading|spoken interaction|spoken production)(?:\s+(?:understanding|speaking|writing|listening|reading|spoken interaction|spoken production))*$|lorem ipsum|your name here|\bexample:|specify in what context|understanding\s+speaking\s+writing|remove any headings|add separate entries/i;
const SUBLABEL = /^\s*(mother tongue\(?s?\)?|other language\(?s?\)?|digital skills|computer skills|communication skills|technical skills|soft skills)\s*[:\-–]?\s+(.+)$/i;
function cleanLines(text) {
  const out = [];
  let dropped = 0; let skipNext = false;
  const src = String(text || '').split('\n');
  // a heading wrapped over two lines in a narrow column ("EDUCATION AND" / "TRAINING")
  for (let i = 0; i + 1 < src.length; i += 1) {
    const a = src[i].trim(); const b = src[i + 1].trim();
    const capsHead = (b.match(/^[A-Z][A-Z&/]+(?:\s[A-Z][A-Z&/]+)*(?=\s+[A-Z][a-z]|\s*$|\t|\s{2})/) || [''])[0];
    if (/^[A-Z][A-Z &/]{2,30}$/.test(a) && capsHead && !headingOf(a) && headingOf(`${a} ${capsHead}`)) {
      src[i] = `${a} ${capsHead}`; src[i + 1] = b.slice(capsHead.length).trim();
    }
  }
  for (let l of src) {
    const sub = l.match(SUBLABEL);
    if (sub) { out.push(sub[1], sub[2]); continue; }
    l = l.replace(/\[[^\]]{6,}\]/g, ' ').replace(/\s+$/, '');
    // the wrapped tail of a template instruction ("leadership (currently responsible …)")
    if (skipNext && /^\s*[a-z(]/.test(l)) { skipNext = false; continue; }
    skipNext = false;
    if (PLACEHOLDER.test(l)) {
      dropped += 1; skipNext = true; // keep a heading that starts the line ("WORK EXPERIENCE Replace with …")
      const h = l.match(/^\s*([A-Z][A-Z &/()-]{3,40}?)(?=\s+[A-Z][a-z]|\s*$)/);
      if (h && headingOf(h[1])) out.push(h[1]);
      continue;
    }
    // "EDUCATION AND TRAINING  BS Computer Science …" (heading column + content column on one line)
    const m = l.match(/^\s*([A-Z][A-Z &/()-]{3,40}?)\s{1,}(?=[A-Z0-9(][a-z0-9])(.+)$/);
    if (m && headingOf(m[1])) { out.push(m[1], m[2]); continue; }
    out.push(l);
  }
  out.dropped = dropped;
  return out;
}

export function parseCvDetails(text) {
  const lines = cleanLines(text);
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
  const pk = all.match(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)?), ?Pakistan\b/);
  if (pk) personal.location = `${pk[1]}, Pakistan`;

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
      personal.name = n === n.toUpperCase() ? n.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : n; personal.title = tidy(t); nameRow.add(prev[0]); nameRow.add(prev[1]); break;
    }
  }

  // fallback: the first short "Firstname Lastname" line near the top (shown for checking)
  if (!personal.name) {
    const top = trimmed.filter((l) => l && !isJunk(l)).slice(0, 8);
    const i = top.findIndex((l) => /^[A-Z][a-zA-Z.'-]+(\s[A-Z][a-zA-Z.'-]+){1,3}$/.test(l) && !headingOf(l) && !/curriculum|vitae|resume|\bcv\b/i.test(l));
    if (i >= 0) { const n = top[i]; personal.name = n === n.toUpperCase() ? n.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : n; nameRow.add(trimmed.indexOf(n)); }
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
    const m = e.title.match(/^(.+?)\s+[—–]\s+(.+)$/);
    return m ? { ...e, title: m[1], detail: [m[2], e.detail].filter(Boolean).join(' · ') } : e;
  });
  const languages = uniq(splitList(items(get('languages'))));
  // a skill must look like a skill: short, not a sentence, not a language already listed, no duplicates
  const clean = (x) => x.replace(/^[-–:•·\s]+|[.;:\s]+$/g, '').trim();
  let skills = uniq(splitList(items(get('skills'))).map(clean).filter((x) => x && x.split(/\s+/).length <= 6 && !languages.some((l) => l.toLowerCase().startsWith(x.toLowerCase()))));
  if (!skills.length) {
    const body = lines.join('\n');
    skills = TECH_TERMS.filter((t) => new RegExp(`(^|[^A-Za-z0-9+#.])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9+#])`, 'i').test(body));
    if (skills.length) uncertain.push('skills');
  }
  const softSkills = skills.filter(isSoftSkill);
  const technicalSkills = skills.filter((x) => !isSoftSkill(x));
  const projects = items(get('projects')).map(project);
  const certifications = items(get('certifications'));
  const achievements = items(get('achievements')).map((a) => tidy(a, { sentence: true }));
  const interests = uniq(splitList(get('interests').filter((l) => !isJunk(l) && /[A-Za-z]{3,}/.test(l)).map((l) => l.replace(BULLET, ''))));

  const details = { personal, summary, education, experience, projects, languages, certifications };
  // an unfilled template (mostly "Replace with …" instructions): report it and fill nothing
  const realLines = lines.filter((l) => l.trim() && !headingOf(l) && !isJunk(l)).length;
  if (lines.dropped >= 6 && lines.dropped >= realLines) {
    const empty = { personal: { name: '', title: '', email: '', phone: '', location: '', linkedin: '' }, summary: '', education: [], experience: [], projects: [], languages: [], certifications: [] };
    return { details: empty, skills: [], technicalSkills: [], softSkills: [], interests: [], achievements: [], missing: [...CV_BLOCKS], uncertain: [], headings: order, template: true };
  }
  const found = {
    personal: Object.values(personal).some(Boolean), summary: Boolean(summary), education: education.length > 0,
    experience: experience.length > 0, skills: skills.length > 0, languages: languages.length > 0, projects: projects.length > 0,
    certifications: certifications.length > 0, achievements: achievements.length > 0, interests: interests.length > 0,
  };
  const missing = CV_BLOCKS.filter((b) => !found[b]);
  for (const k of ['name', 'email', 'phone']) if (!personal[k]) uncertain.push(`personal.${k}`);
  education.forEach((e, i) => { if (!e.dates) uncertain.push(`education.${i}.dates`); });
  return { details, skills, technicalSkills, softSkills, interests, achievements, missing, uncertain, headings: order };
}

/** One line per education entry, for the older `education` text column (used in scoring). */
export const educationText = (list) => (list || []).filter((e) => e.title || e.detail)
  .map((e) => [e.title, e.detail].filter(Boolean).join(', ') + (e.dates ? ` (${e.dates})` : '')).join('; ');
