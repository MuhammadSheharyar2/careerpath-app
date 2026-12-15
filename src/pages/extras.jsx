// CV & Skills, Old Test Results, Free Mock Tests
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getCv, saveCv, getTests, addTests, deleteTest, getMockAttempts, saveMockAttempt, getStudentBundle, useLoad } from '../lib/data';
import { scanDocument } from '../lib/scan';
import { FIELD_KEYWORDS, hasKeyword } from '../lib/scanParse';
import { parseCvDetails, educationText, tidy, CV_BLOCKS, isSoftSkill } from '../lib/cvParse';

const uniqCi = (arr) => arr.map((x) => x.trim()).filter((x, i, a) => x && a.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
import { ACCEPT_DOCS } from '../lib/docRead';
import { FIELDS, computeRecommendations, bestField } from '../lib/recommend';
import { QUESTION_BANK, MOCK_INFO, MOCK_MINUTES, shuffled } from '../lib/mockTests';
import { Screen, Button, Field, Chip, Icon, Badge, InfoBox, Progress, ErrorState, EmptyState, Skeleton, useUI } from '../components/ui';

// ---------- shared: the "Scan with AI" card ----------
function ScanCard({ title, text, button, accept = ACCEPT_DOCS, onFile, state }) {
  return (
    <div className="card tint">
      <div className="row">
        <Badge icon="assignment" size={44} tone="white" />
        <div className="grow"><h3>{title}</h3><p className="muted small">{text}</p></div>
      </div>
      <label className={`btn btn-primary${state?.busy ? ' disabled' : ''}`}>
        <Icon name="search" size={20} />{state?.busy ? 'Reading…' : button}
        <input type="file" accept={accept} hidden disabled={state?.busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
      </label>
      {state?.busy && <Progress value={state.progress || 10} />}
      {state?.text && <p className="small" style={{ color: state.ok === false ? 'var(--red)' : 'var(--ink)' }}>{state.text}</p>}
    </div>
  );
}

// Chips you can add and remove
function TagInput({ label, values, onChange, placeholder, readOnly }) {
  const [text, setText] = useState('');
  const add = () => {
    const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
    const next = [...values];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p);
    onChange(next.slice(0, 40));
    setText('');
  };
  return (
    <div className="stack-sm">
      <span className="field-label">{label}</span>
      <div className="row-wrap">
        {values.length === 0 && <span className="muted small">None yet</span>}
        {values.map((v) => (
          <Chip key={v} selected onClick={() => !readOnly && onChange(values.filter((x) => x !== v))}>{v}{!readOnly && ' ✕'}</Chip>
        ))}
      </div>
      {!readOnly && (
        <div className="row">
          <div className="grow"><Field><input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} aria-label={label} /></Field></div>
          <Button type="button" variant="secondary" className="btn-small" onClick={add} disabled={!text.trim()}><Icon name="add" size={16} />Add</Button>
        </div>
      )}
    </div>
  );
}

const signalsFromText = (cv) => {
  const text = [cv.education, ...cv.skills, ...(cv.softSkills || []), ...cv.interests, ...cv.achievements].join(' ').toLowerCase();
  return Object.fromEntries(Object.entries(FIELD_KEYWORDS).map(([f, words]) => [f, Math.min(10, words.filter((w) => hasKeyword(text, w)).length * 2)]));
};

// ---------- CV & Skills (CV builder) ----------
const BLANK_ENTRY = { title: '', detail: '', dates: '', description: '' };
const BLOCK_LABEL = { personal: 'Personal details', summary: 'Professional summary', education: 'Education', experience: 'Experience & internships', skills: 'Skills', languages: 'Languages', projects: 'Projects', certifications: 'Certifications & courses', achievements: 'Achievements', interests: 'Interests' };

/** Small flag next to a block title after a scan: not on the CV, or read without a clear heading. */
function BlockFlag({ block, info }) {
  if (!info) return null;
  if (info.missing.includes(block)) return <span className="cv-flag">Not found on your CV — add it if you have it</span>;
  if (info.uncertain.some((u) => u === block || u.startsWith(`${block}.`))) return <span className="cv-flag warn">Please check — not read clearly</span>;
  return <span className="cv-flag ok">From your CV</span>;
}

function EntryList({ items, onChange, readOnly, labels, addLabel }) {
  const set = (i, k, v) => onChange(items.map((e, j) => (j === i ? { ...e, [k]: v } : e)));
  return (
    <div className="stack-sm">
      {items.length === 0 && <span className="muted small">None yet</span>}
      {items.map((e, i) => (
        <div className="cv-entry" key={i}>
          <div className="cv-entry-grid">
            <Field label={labels.title}><input value={e.title} onChange={(x) => set(i, 'title', x.target.value)} disabled={readOnly} /></Field>
            <Field label={labels.dates}><input value={e.dates} onChange={(x) => set(i, 'dates', x.target.value)} placeholder="e.g. 2022 – 2024" disabled={readOnly} className={!e.dates && labels.needDates ? 'cv-missing' : ''} /></Field>
            <Field label={labels.detail}><input value={e.detail} onChange={(x) => set(i, 'detail', x.target.value)} disabled={readOnly} /></Field>
          </div>
          {labels.description && <Field label={labels.description}><textarea rows={2} value={e.description} onChange={(x) => set(i, 'description', x.target.value)} disabled={readOnly} /></Field>}
          {!readOnly && <Button type="button" variant="ghost" className="btn-small" onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon name="delete" size={16} />Remove</Button>}
        </div>
      ))}
      {!readOnly && <div><Button type="button" variant="secondary" className="btn-small" onClick={() => onChange([...items, { ...BLANK_ENTRY }])}><Icon name="add" size={16} />{addLabel}</Button></div>}
    </div>
  );
}

const fromRow = (r) => {
  const d = r?.details || {};
  const education = d.education?.length ? d.education : r?.education ? [{ ...BLANK_ENTRY, title: r.education }] : [];
  return {
    personal: { name: '', title: '', email: '', phone: '', location: '', linkedin: '', ...(d.personal || {}) },
    summary: d.summary || '', education, experience: d.experience || [], projects: d.projects || [],
    languages: d.languages || [], certifications: d.certifications || [],
    // technical and soft skills are kept apart; older saved CVs (one list) are split by type
    ...(() => {
      const all = r?.skills || [];
      const soft = Array.isArray(d.soft_skills) ? d.soft_skills : all.filter(isSoftSkill);
      const lower = soft.map((x) => x.toLowerCase());
      return { skills: all.filter((x) => !lower.includes(x.toLowerCase())), softSkills: soft };
    })(),
    interests: r?.interests || [], achievements: r?.achievements || [],
    field_signals: r?.field_signals || {}, source: r?.source || 'manual',
  };
};
const hasContent = (c) => Boolean(Object.values(c.personal).some(Boolean) || c.summary || c.education.length || c.experience.length || c.projects.length
  || c.languages.length || c.certifications.length || c.skills.length || c.softSkills.length || c.interests.length || c.achievements.length);

async function fileKey(file) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return `cv-scan2:${[...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  } catch { return null; }
}

/** Printable CV (also used for "Download PDF" through the browser's Save as PDF). */
function CvPreview({ cv }) {
  const p = cv.personal;
  const contact = [p.email, p.phone, p.location, p.linkedin].filter(Boolean);
  const Section = ({ title, show, children }) => (show ? <section><h3>{title}</h3>{children}</section> : null);
  const Entries = ({ list }) => list.filter((e) => e.title || e.detail).map((e, i) => (
    <div className="cvp-entry" key={i}>
      <div className="cvp-row"><b>{e.title}</b><span>{e.dates}</span></div>
      {e.detail && <div className="cvp-sub">{e.detail}</div>}
      {e.description && <p>{e.description}</p>}
    </div>
  ));
  return (
    <div className="cv-paper" aria-label="CV preview">
      <header>
        {p.name ? <h2>{p.name}</h2> : <h2 className="cvp-missing">Add your name in Personal details</h2>}
        {p.title && <div className="cvp-title">{p.title}</div>}
        {contact.length > 0 && <div className="cvp-contact">{contact.join('  ·  ')}</div>}
      </header>
      <Section title="Professional Summary" show={cv.summary}><p>{cv.summary}</p></Section>
      <Section title="Education" show={cv.education.length}><Entries list={cv.education} /></Section>
      <Section title="Experience" show={cv.experience.length}><Entries list={cv.experience} /></Section>
      <Section title="Projects" show={cv.projects.length}>{cv.projects.filter((x) => x.title).map((x, i) => <div className="cvp-entry" key={i}><b>{x.title}</b>{x.detail && <span className="cvp-sub"> {x.detail}</span>}</div>)}</Section>
      <Section title="Technical Skills" show={cv.skills.length}><p>{cv.skills.join(' · ')}</p></Section>
      <Section title="Soft Skills" show={cv.softSkills.length}><p>{cv.softSkills.join(' · ')}</p></Section>
      <Section title="Certifications & Courses" show={cv.certifications.length}><ul>{cv.certifications.map((x) => <li key={x}>{x}</li>)}</ul></Section>
      <Section title="Achievements" show={cv.achievements.length}><ul>{cv.achievements.map((x) => <li key={x}>{x}</li>)}</ul></Section>
      <Section title="Languages" show={cv.languages.length}><p>{cv.languages.join(' · ')}</p></Section>
      <Section title="Interests" show={cv.interests.length}><p>{cv.interests.join(' · ')}</p></Section>
    </div>
  );
}

export function CvProfile() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const { confirm } = useUI();
  const readOnly = profile.role !== 'student';
  const [cv, setCv] = useState(null);
  const [scan, setScan] = useState(null);
  const [scanInfo, setScanInfo] = useState(null); // { missing, uncertain } after a scan
  const [checked, setChecked] = useState(false);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const { loading, error, data, reload } = useLoad(() => (studentId ? getCv(studentId) : Promise.resolve(null)), [studentId]);

  useEffect(() => { if (!loading && !error) setCv(fromRow(data)); }, [loading, error, data]);

  if (!studentId) return <Screen title="CV & Skills"><EmptyState icon="link" title="No child linked" action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="CV & Skills"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !cv) return <Screen title="CV & Skills"><Skeleton cards={2} /></Screen>;

  const set = (k, v) => setCv((c) => ({ ...c, [k]: v }));
  const setP = (k, v) => setCv((c) => ({ ...c, personal: { ...c.personal, [k]: v } }));

  const onFile = async (file) => {
    setScan({ busy: true, text: 'Reading your CV…' }); setMsg(null);
    try {
      // the same file is never read twice in this session
      const key = await fileKey(file);
      let result = key && JSON.parse(sessionStorage.getItem(key) || 'null');
      if (!result) {
        const r = await scanDocument('cv', file, (p, label) => setScan({ busy: true, progress: p, text: label || `Reading… ${p}%` }));
        // PDFs: read in stored order and in position order, keep whichever fills more blocks
        const tries = [r.rawText, r.rawLayout].filter(Boolean).map((t) => parseCvDetails(t));
        const parsed = tries.length ? tries.reduce((a, b) => (b.missing.length < a.missing.length ? b : a)) : null;
        result = {
          source: r.source, is_cv: r.is_cv, field_signals: r.field_signals || {},
          // skills come only from what the CV says (never from the old keyword list once the CV was parsed)
          details: parsed?.details || {}, skills: parsed ? parsed.skills : r.skills || [],
          soft_skills: parsed ? parsed.softSkills : (r.skills || []).filter(isSoftSkill),
          interests: parsed?.interests?.length ? parsed.interests : r.interests || [],
          achievements: parsed?.achievements?.length ? parsed.achievements : r.achievements || [],
          missing: parsed?.missing || [], uncertain: parsed?.uncertain || [], template: Boolean(parsed?.template),
        };
        if (key) try { sessionStorage.setItem(key, JSON.stringify(result)); } catch { /* storage full: just don't cache */ }
      }
      const d = result.details;
      const read = fromRow({ details: { ...d, soft_skills: result.soft_skills }, skills: result.skills, interests: result.interests, achievements: result.achievements, field_signals: result.field_signals, source: result.source });
      if (result.template) { setScan({ ok: false, text: 'This looks like an empty CV template (it still has "Replace with …" instructions). Nothing was filled in. Upload your own completed CV instead.' }); return; }
      if (!result.is_cv && !hasContent(read)) { setScan({ ok: false, text: "This doesn't look like a CV, or the photo is unclear. Try a clearer photo or type your details below." }); return; }

      let replace = true;
      if (hasContent(cv)) {
        replace = await confirm({ title: 'Fill the form from this CV?', text: 'Fields that already have details will be replaced by what was read from the file. Choose Cancel to fill only the empty fields. Nothing is saved until you press Save.', confirmLabel: 'Replace fields' });
      }
      const pick = (cur, next) => (replace ? (Array.isArray(next) ? (next.length ? next : cur) : next || cur) : (Array.isArray(cur) ? (cur.length ? cur : next) : cur || next));
      setCv((c) => ({
        personal: Object.fromEntries(Object.keys(c.personal).map((k) => [k, pick(c.personal[k], read.personal[k])])),
        summary: pick(c.summary, read.summary), education: pick(c.education, read.education), experience: pick(c.experience, read.experience),
        projects: pick(c.projects, read.projects), languages: pick(c.languages, read.languages), certifications: pick(c.certifications, read.certifications),
        skills: pick(c.skills, read.skills), softSkills: pick(c.softSkills, read.softSkills), interests: pick(c.interests, read.interests), achievements: pick(c.achievements, read.achievements),
        field_signals: read.field_signals, source: result.source === 'ai' ? 'ai' : 'ocr',
      }));
      setScanInfo({ missing: result.missing, uncertain: result.uncertain }); setChecked(false);
      const filled = CV_BLOCKS.filter((b) => !result.missing.includes(b));
      setScan({ ok: true, text: `Read ${filled.length} of ${CV_BLOCKS.length} sections from your CV. Check every field below — blocks marked "Please check" or "Not found" need your attention — then confirm and save.` });
    } catch (e) { setScan({ ok: false, text: e.message }); }
  };

  const save = async () => {
    setMsg(null);
    if (!hasContent(cv)) { setMsg({ ok: false, text: 'Nothing to save yet. Scan your CV or add some details first.' }); return; }
    if (scanInfo && !checked) { setMsg({ ok: false, text: 'Please check the details read from your CV and tick "I have checked these details" first.' }); return; }
    if (data && !(await confirm({ title: 'Replace your saved CV?', text: 'Your saved CV will be updated with the details on this page.', confirmLabel: 'Replace saved CV' }))) return;
    setBusy(true);
    try {
      const clean = (list) => list.map((e) => ({ title: tidy(e.title), detail: tidy(e.detail), dates: e.dates.trim(), description: tidy(e.description, { sentence: Boolean(e.description.trim()) }) })).filter((e) => e.title || e.detail || e.description);
      const education = clean(cv.education);
      const experience = clean(cv.experience);
      const achievements = cv.achievements.map((a) => a.trim()).filter(Boolean);
      const certifications = cv.certifications.map((a) => a.trim()).filter(Boolean);
      const next = { ...cv, education, experience, achievements, certifications, summary: tidy(cv.summary, { sentence: Boolean(cv.summary.trim()) }) };
      const fromText = signalsFromText({ education: educationText(education), skills: next.skills, softSkills: next.softSkills, interests: next.interests, achievements: [...achievements, ...experience.map((e) => `${e.title} ${e.description}`)] });
      const field_signals = Object.fromEntries(Object.keys(FIELDS).map((f) => [f, Math.max(Number(cv.field_signals[f]) || 0, fromText[f])]));
      await saveCv(studentId, {
        education: educationText(education) || null, skills: uniqCi([...next.skills, ...next.softSkills]), interests: next.interests, achievements, field_signals, source: cv.source,
        details: { soft_skills: uniqCi(next.softSkills), personal: next.personal, summary: next.summary, education, experience, projects: next.projects.filter((x) => x.title), languages: next.languages, certifications },
      });
      setCv({ ...next, field_signals }); setScanInfo(null); reload();
      setMsg({ ok: true, text: 'Saved. Your CV now counts towards your career recommendations.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };

  const downloadPdf = () => {
    const title = document.title;
    document.title = `${cv.personal.name || 'My'} CV`;
    document.body.classList.add('print-cv');
    const done = () => { document.body.classList.remove('print-cv'); document.title = title; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setPreview(true);
    setTimeout(() => { window.print(); setTimeout(done, 1000); }, 50);
  };

  const signals = Object.entries(cv.field_signals || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const head = (block, extra) => <div className="cv-block-head"><h3>{BLOCK_LABEL[block]}</h3><BlockFlag block={block} info={scanInfo} />{extra}</div>;
  const P = (k, label, placeholder) => (
    <Field label={label}><input value={cv.personal[k]} onChange={(e) => setP(k, e.target.value)} placeholder={placeholder} disabled={readOnly} className={scanInfo && !cv.personal[k] ? 'cv-missing' : ''} /></Field>
  );

  return (
    <Screen title="CV & Skills">
      <p className="muted">Build your CV here. Scan an existing CV to fill the blocks, check them, then save, preview or download it as a PDF. Skills and achievements also add a little to your career match.</p>
      {!readOnly && (
        <ScanCard title="Scan your CV" text="Upload your CV as a PDF, Word file (.docx / .doc) or photo. Each section is filled into the matching block below. Nothing is added that is not on your CV." button="Upload CV (PDF, Word or photo)" onFile={onFile} state={scan} />
      )}

      <div className="card stack">
        {head('personal')}
        <div className="cv-grid">{P('name', 'Full name')}{P('title', 'Headline', 'e.g. Computer Science Student')}{P('email', 'Email')}{P('phone', 'Phone')}{P('location', 'City, country')}{P('linkedin', 'LinkedIn / website')}</div>
      </div>
      <div className="card stack">
        {head('summary')}
        <Field><textarea rows={3} value={cv.summary} onChange={(e) => set('summary', e.target.value)} placeholder="2–3 sentences about you" disabled={readOnly} /></Field>
      </div>
      <div className="card stack">{head('education')}<EntryList items={cv.education} onChange={(v) => set('education', v)} readOnly={readOnly} addLabel="Add education" labels={{ title: 'Institution / qualification', detail: 'Degree, group or details', dates: 'Years', needDates: Boolean(scanInfo) }} /></div>
      <div className="card stack">{head('experience')}<EntryList items={cv.experience} onChange={(v) => set('experience', v)} readOnly={readOnly} addLabel="Add experience" labels={{ title: 'Role', detail: 'Organisation', dates: 'Years', description: 'What you did' }} /></div>
      <div className="card stack">
        {head('projects')}
        {cv.projects.length === 0 && <span className="muted small">None yet</span>}
        {cv.projects.map((x, i) => (
          <div className="cv-grid" key={i}>
            <Field label="Project"><input value={x.title} onChange={(e) => set('projects', cv.projects.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)))} disabled={readOnly} /></Field>
            <Field label="Details" trailing={!readOnly && <button type="button" className="icon-btn" aria-label="Remove project" onClick={() => set('projects', cv.projects.filter((_, j) => j !== i))}><Icon name="delete" size={16} /></button>}><input value={x.detail} onChange={(e) => set('projects', cv.projects.map((y, j) => (j === i ? { ...y, detail: e.target.value } : y)))} disabled={readOnly} /></Field>
          </div>
        ))}
        {!readOnly && <div><Button type="button" variant="secondary" className="btn-small" onClick={() => set('projects', [...cv.projects, { title: '', detail: '' }])}><Icon name="add" size={16} />Add project</Button></div>}
      </div>
      <div className="card stack">
        {head('skills')}
        <TagInput label="Technical skills" values={cv.skills} onChange={(v) => set('skills', v)} placeholder="e.g. Python, Excel, AutoCAD" readOnly={readOnly} />
        <TagInput label="Soft skills" values={cv.softSkills} onChange={(v) => set('softSkills', v)} placeholder="e.g. Communication, Teamwork" readOnly={readOnly} />
      </div>
      <div className="card stack">{head('languages')}<TagInput label="" values={cv.languages} onChange={(v) => set('languages', v)} placeholder="e.g. English, Urdu" readOnly={readOnly} /></div>
      <div className="card stack">
        {head('certifications')}
        <Field><textarea rows={2} value={cv.certifications.join('\n')} onChange={(e) => set('certifications', e.target.value.split('\n'))} placeholder="One per line, e.g. CCNA (2024)" disabled={readOnly} /></Field>
      </div>
      <div className="card stack">
        {head('achievements')}
        <Field><textarea rows={3} value={cv.achievements.join('\n')} onChange={(e) => set('achievements', e.target.value.split('\n'))} placeholder={'One per line, e.g. 1st position in science fair'} disabled={readOnly} /></Field>
      </div>
      <div className="card stack">{head('interests')}<TagInput label="" values={cv.interests} onChange={(v) => set('interests', v)} placeholder="e.g. Robotics, Reading" readOnly={readOnly} /></div>

      {signals.length > 0 && (
        <div className="card flat">
          <h3>Your CV points to</h3>
          {signals.map(([f, v]) => (
            <div className="row" key={f}><span style={{ width: 150, fontSize: 14 }}>{FIELDS[f]}</span><Progress value={v * 10} /><span className="muted small">{v}/10</span></div>
          ))}
        </div>
      )}
      {scanInfo && !readOnly && (
        <label className="confirm-box"><input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />I have checked these details against my CV and corrected anything that was wrong.</label>
      )}
      {msg && <InfoBox icon={msg.ok ? 'check_circle' : 'error'} tone={msg.ok ? 'info' : 'error'}>{msg.text}</InfoBox>}
      <div className="row-wrap">
        {!readOnly && <Button onClick={save} disabled={busy || (scanInfo && !checked)}>{busy ? 'Saving…' : 'Save CV'}</Button>}
        <Button variant="secondary" onClick={() => setPreview((v) => !v)}><Icon name="visibility" size={18} />{preview ? 'Hide preview' : 'Preview CV'}</Button>
        <Button variant="secondary" onClick={downloadPdf} disabled={!hasContent(cv)}><Icon name="file" size={18} />Download PDF</Button>
      </div>
      {preview && <CvPreview cv={cv} />}
    </Screen>
  );
}

// ---------- Old Test Results ----------
const blankTest = () => ({ test_name: '', test_date: '', obtained: '', total: '', source: 'manual' });
const TEST_SUGGESTIONS = ['MDCAT', 'ECAT', 'NTS NAT', 'ETEA', 'NUST NET', 'SAT', 'School test', 'Mock test'];

export function TestResults() {
  const { profile, studentId } = useAuth();
  const { confirm } = useUI();
  const navigate = useNavigate();
  const readOnly = profile.role !== 'student';
  const [rows, setRows] = useState([blankTest()]);
  const [scan, setScan] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const { loading, error, data, reload } = useLoad(() => (studentId ? getTests(studentId) : Promise.resolve([])), [studentId]);

  if (!studentId) return <Screen title="Old Test Results"><EmptyState icon="link" title="No child linked" action="Go to Home" onAction={() => navigate('/home')} /></Screen>;

  const setRow = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: k === 'obtained' || k === 'total' ? v.replace(/[^0-9.]/g, '') : v } : x)));
  const onFile = async (file) => {
    setScan({ busy: true, text: 'Reading your result…' }); setMsg(null);
    try {
      const r = await scanDocument('test', file, (p, label) => setScan({ busy: true, progress: p, text: label || `Reading… ${p}%` }));
      if (!r.is_test_result || !r.tests.length) { setScan({ ok: false, text: "We couldn't find test marks on this file. Try a clearer photo or type them below." }); return; }
      const found = r.tests.map((t) => ({ test_name: t.test_name, test_date: t.test_date || '', obtained: String(t.obtained), total: String(t.total), source: r.source }));
      setRows((old) => [...found, ...old.filter((x) => x.test_name || x.obtained)]);
      setScan({ ok: true, text: `${r.source === 'ai' ? 'AI found' : 'Found'} ${found.length} test result${found.length === 1 ? '' : 's'}. Check them below, then tap Save.` });
    } catch (e) { setScan({ ok: false, text: e.message }); }
  };

  const save = async () => {
    setMsg(null);
    const filled = rows.filter((r) => r.test_name || r.obtained || r.total);
    const problems = filled.filter((r) => !r.test_name.trim() || r.obtained === '' || !Number(r.total) || Number(r.obtained) > Number(r.total));
    if (!filled.length) { setMsg({ ok: false, text: 'Add at least one test.' }); return; }
    if (problems.length) { setMsg({ ok: false, text: 'Each test needs a name, and obtained marks cannot be more than total marks.' }); return; }
    setBusy(true);
    try {
      await addTests(studentId, filled.map((r) => ({ test_name: r.test_name.trim(), test_date: r.test_date.trim() || null, obtained: Number(r.obtained), total: Number(r.total), source: r.source })));
      setRows([blankTest()]);
      setScan(null);
      setMsg({ ok: true, text: 'Saved.' });
      reload();
    } catch (e) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };
  const remove = async (t) => {
    if (!(await confirm({ title: `Delete ${t.test_name}?`, text: 'This test result will be removed permanently.', confirmLabel: 'Delete', danger: true }))) return;
    try { await deleteTest(t.id); reload(); } catch (e) { setMsg({ ok: false, text: e.message }); }
  };

  return (
    <Screen title="Old Test Results">
      <p className="muted">Optional. Keep your earlier entry-test, school-test or mock-test scores in one place.</p>
      {!readOnly && (
        <>
          <ScanCard title="Scan a test result" text="Upload a photo or PDF of a result card (MDCAT, ECAT, NTS, ETEA, school test…). The marks are filled in for you." button="Scan Result (photo or PDF)" onFile={onFile} state={scan} />
          <h2>Add results</h2>
          {rows.map((r, i) => (
            <div className="card flat" key={i}>
              <div className="row between"><h3>Test {i + 1}</h3>{rows.length > 1 && <button className="link-btn" style={{ color: 'var(--red)' }} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>}</div>
              <Field label="Test name"><input list="test-names" value={r.test_name} onChange={(e) => setRow(i, 'test_name', e.target.value)} placeholder="e.g. MDCAT 2026" /></Field>
              <div className="two-col">
                <Field label="Marks obtained"><input inputMode="decimal" value={r.obtained} onChange={(e) => setRow(i, 'obtained', e.target.value)} placeholder="e.g. 152" /></Field>
                <Field label="Total marks"><input inputMode="decimal" value={r.total} onChange={(e) => setRow(i, 'total', e.target.value)} placeholder="e.g. 200" /></Field>
              </div>
              <Field label="Date / year (optional)"><input value={r.test_date} onChange={(e) => setRow(i, 'test_date', e.target.value)} placeholder="e.g. Aug 2026" /></Field>
            </div>
          ))}
          <datalist id="test-names">{TEST_SUGGESTIONS.map((t) => <option key={t} value={t} />)}</datalist>
          <Button variant="secondary" onClick={() => setRows([...rows, blankTest()])}><Icon name="add" size={18} />Add another test</Button>
          {msg && <InfoBox icon={msg.ok ? 'check_circle' : 'error'} tone={msg.ok ? 'info' : 'error'}>{msg.text}</InfoBox>}
          <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save Results'}</Button>
        </>
      )}
      <h2>Saved results</h2>
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={1} /> : data.length === 0 ? (
        <p className="muted">No test results saved yet.</p>
      ) : data.map((t) => {
        const pct = Math.round((t.obtained / t.total) * 1000) / 10;
        return (
          <div className="card flat" key={t.id}>
            <div className="row between">
              <div className="grow"><b>{t.test_name}</b><div className="muted small">{t.test_date || 'No date'}{t.source !== 'manual' ? ' · scanned' : ''}</div></div>
              <b className="match" style={{ fontSize: 16 }}>{t.obtained} / {t.total}</b>
              {!readOnly && <button className="icon-btn" aria-label="Delete" onClick={() => remove(t)}><Icon name="delete" size={20} color="var(--red)" /></button>}
            </div>
            <div className="row"><Progress value={pct} /><span className="muted small">{pct}%</span></div>
          </div>
        );
      })}
    </Screen>
  );
}

// ---------- Free Mock Tests: choose a field ----------
export function MockHome() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const isStudent = profile.role === 'student';
  const { loading, error, data, reload } = useLoad(async () => {
    if (!studentId) return null;
    const [bundle, attempts] = await Promise.all([getStudentBundle(studentId), getMockAttempts(studentId)]);
    const recs = computeRecommendations(bundle);
    const best = bundle.academic && bundle.assessment?.completed ? bestField(recs, bundle.assessment.answers) : null;
    return { best, attempts };
  }, [studentId]);

  if (!studentId) return <Screen title="Free mock tests"><EmptyState icon="link" title="No child linked" action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="Free mock tests"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="Free mock tests"><Skeleton cards={3} /></Screen>;

  const order = Object.keys(MOCK_INFO).sort((a, b) => (b === data.best?.field) - (a === data.best?.field));
  return (
    <Screen title="Free mock tests">
      <p className="muted">Free practice tests for each field: {QUESTION_BANK.tech.length} questions, {MOCK_MINUTES} minutes. Questions come in a new order every time.</p>
      {order.map((f) => {
        const last = data.attempts.find((a) => a.field === f);
        return (
          <div className="card" key={f} style={f === data.best?.field ? { border: '2px solid var(--primary)' } : undefined}>
            <div className="row">
              <Badge icon={f === 'medical' ? 'people' : f === 'business' ? 'work' : f === 'engineering' ? 'settings' : 'school'} size={44} />
              <div className="grow">
                <div className="card-title">{MOCK_INFO[f].title}</div>
                {f === data.best?.field && <span className="pill pill-ok">Your best field</span>}
              </div>
            </div>
            <p className="muted small">{MOCK_INFO[f].style}</p>
            {last && <p className="small">Last score: <b>{last.score}/{last.total}</b> ({Math.round((last.score / last.total) * 100)}%)</p>}
            {isStudent && <Button variant={f === data.best?.field ? 'primary' : 'secondary'} onClick={() => navigate(`/mock/${f}`)}>Start Test</Button>}
          </div>
        );
      })}
      <h2>Your attempts</h2>
      {data.attempts.length === 0 ? <p className="muted">No attempts yet.</p> : data.attempts.map((a) => (
        <div className="row between card flat" key={a.id} style={{ flexDirection: 'row' }}>
          <div className="grow"><b>{MOCK_INFO[a.field].title}</b><div className="muted small">{new Date(a.created_at).toLocaleString()}</div></div>
          <b className="match" style={{ fontSize: 16 }}>{a.score}/{a.total}</b>
        </div>
      ))}
    </Screen>
  );
}

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// ---------- Free Mock Test: taking the test ----------
export function MockRun() {
  const { field } = useParams();
  const { studentId } = useAuth();
  const { confirm } = useUI();
  const navigate = useNavigate();
  const [round, setRound] = useState(0);
  const questions = useMemo(() => (QUESTION_BANK[field] ? shuffled(QUESTION_BANK[field]) : []), [field, round]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [left, setLeft] = useState(MOCK_MINUTES * 60);
  const [result, setResult] = useState(null);
  const [saveErr, setSaveErr] = useState('');
  const started = useRef(Date.now());
  const submitted = useRef(false);

  const submit = async () => {
    if (submitted.current) return;
    submitted.current = true;
    const score = questions.filter((q) => answers[q.id] === q.answer).length;
    const duration = Math.round((Date.now() - started.current) / 1000);
    setResult({ score, total: questions.length, duration });
    try {
      await saveMockAttempt(studentId, {
        field, score, total: questions.length, duration_sec: duration,
        answers: questions.map((q) => ({ q: q.id, chosen: answers[q.id] ?? null })),
      });
    } catch (e) { setSaveErr(`Your score could not be saved (${e.message}).`); }
  };

  useEffect(() => {
    if (result) return undefined;
    const t = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(t); submit(); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(t);
  });

  if (!QUESTION_BANK[field]) return <Screen title="Mock Test"><EmptyState title="Test not found" action="Back" onAction={() => navigate('/mock')} /></Screen>;

  const restart = () => {
    submitted.current = false; started.current = Date.now();
    setAnswers({}); setIdx(0); setLeft(MOCK_MINUTES * 60); setResult(null); setSaveErr(''); setRound((r) => r + 1);
  };

  if (result) {
    const pct = Math.round((result.score / result.total) * 100);
    const band = pct >= 80 ? 'Excellent! You are well prepared for this field.' : pct >= 60 ? 'Good work. Revise the questions you missed.' : pct >= 40 ? 'Fair. More practice will help.' : 'Keep practising: review the explanations below.';
    return (
      <Screen title="Mock Test Result">
        <div className="card tint" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="label-caps">{MOCK_INFO[field].title}</span>
          <div style={{ fontSize: 40, fontWeight: 700, color: 'var(--primary)' }}>{result.score} / {result.total}</div>
          <Progress value={pct} />
          <p>{pct}% · {fmt(result.duration)} taken</p>
          <p className="muted">{band}</p>
        </div>
        {saveErr && <InfoBox icon="error" tone="error">{saveErr}</InfoBox>}
        <div className="two-col">
          <Button variant="secondary" onClick={() => navigate('/mock')}>All Tests</Button>
          <Button onClick={restart}>Try Again</Button>
        </div>
        <h2>Review your answers</h2>
        {questions.map((q, i) => {
          const chosen = answers[q.id];
          const ok = chosen === q.answer;
          return (
            <div className="card flat" key={q.id}>
              <div className="row"><Icon name={ok ? 'check_circle' : 'error'} size={20} color={ok ? 'var(--green)' : 'var(--red)'} /><b className="grow">{i + 1}. {q.q}</b></div>
              {!ok && <p className="small" style={{ color: 'var(--red)' }}>Your answer: {chosen === undefined ? 'not answered' : q.options[chosen]}</p>}
              <p className="small" style={{ color: 'var(--green)' }}>Correct: {q.options[q.answer]}</p>
              <p className="muted small">{q.explain}</p>
            </div>
          );
        })}
      </Screen>
    );
  }

  const q = questions[idx];
  const answered = Object.keys(answers).length;
  return (
    <Screen title={`${MOCK_INFO[field].title} Mock Test`}>
      <div className="row between">
        <h3>Question {idx + 1} of {questions.length}</h3>
        <span className="pill" style={{ background: left < 60 ? 'rgba(211,47,47,.12)' : 'var(--primary-50)', color: left < 60 ? 'var(--red)' : 'var(--primary)', fontSize: 13 }}>⏱ {fmt(left)}</span>
      </div>
      <Progress value={(answered / questions.length) * 100} />
      <div className="card">
        <h2>{q.q}</h2>
        {q.options.map((opt, i) => {
          const sel = answers[q.id] === i;
          return (
            <button type="button" key={opt} className={`option${sel ? ' selected' : ''}`} onClick={() => setAnswers({ ...answers, [q.id]: i })}>
              {sel ? <Icon name="check_circle" size={20} /> : <span className="radio" />}{opt}
            </button>
          );
        })}
      </div>
      <div className="row-wrap">
        {questions.map((x, i) => (
          <button key={x.id} type="button" onClick={() => setIdx(i)} aria-label={`Question ${i + 1}`}
            style={{ width: 32, height: 32, borderRadius: 8, border: i === idx ? '2px solid var(--primary)' : '1px solid var(--line-strong)', background: answers[x.id] !== undefined ? 'var(--primary-50)' : 'var(--surface-2)', color: 'var(--ink)', cursor: 'pointer', fontSize: 12 }}>
            {i + 1}
          </button>
        ))}
      </div>
      <div className="spacer" />
      <div className="two-col">
        <Button variant="secondary" onClick={() => setIdx(idx - 1)} disabled={idx === 0}>Previous</Button>
        {idx < questions.length - 1
          ? <Button onClick={() => setIdx(idx + 1)}>Next</Button>
          : <Button onClick={async () => { if (answered === questions.length || await confirm({ title: 'Submit the test?', text: `You answered ${answered} of ${questions.length} questions. Unanswered questions count as wrong.`, confirmLabel: 'Submit' })) submit(); }}>Submit</Button>}
      </div>
    </Screen>
  );
}
