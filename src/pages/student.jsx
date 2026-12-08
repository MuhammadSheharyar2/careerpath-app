// Home, Academic Record, Assessment, Parent Questionnaire, Confirmation (Figma 04–07, 16, 18)
import { Fragment, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { readDmc } from '../lib/scan';
import {
  getAcademic, saveAcademic, getAssessment, saveAssessment, getParentResponse, saveParentResponse,
  getStudentBundle, linkChild, useLoad,
} from '../lib/data';
import {
  QUESTIONS, FIELDS, DEFAULT_SUBJECTS, CITIES, BUDGETS, percent,
  isAcademicComplete, isAssessmentComplete, isParentComplete,
} from '../lib/recommend';
import {
  Screen, Button, Field, Chip, Icon, Badge, InfoBox, ListRow, Progress, ErrorState, EmptyState, Skeleton,
} from '../components/ui';

// ---------- parent: link a child with their code ----------
export function LinkChildCard({ onLinked }) {
  const { refresh, setActiveChild } = useAuth();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const child = await linkChild(code);
      setActiveChild(child.id);
      await refresh();
      setMsg({ ok: true, text: `Linked to ${child.full_name}.` });
      setCode('');
      onLinked?.();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally { setBusy(false); }
  };
  return (
    <form className="card tint" onSubmit={submit}>
      <h2>Link your child</h2>
      <p className="muted">Ask your child to open <b>Profile</b> in their CareerPath app and tell you their 6-letter code.</p>
      <Field label="Child's code"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. 7F3A9C" maxLength={6} required /></Field>
      {msg && <InfoBox icon={msg.ok ? 'check_circle' : 'error'} tone={msg.ok ? 'info' : 'error'}>{msg.text}</InfoBox>}
      <Button type="submit" disabled={busy || code.length < 6}>{busy ? 'Linking…' : 'Link Child'}</Button>
    </form>
  );
}

function ChildSwitcher() {
  const { kids, activeChild, setActiveChild } = useAuth();
  if (kids.length < 2) return null;
  return (
    <div className="row-wrap">
      {kids.map((k) => <Chip key={k.id} selected={k.id === activeChild?.id} onClick={() => setActiveChild(k.id)}>{k.full_name}</Chip>)}
    </div>
  );
}

// ---------- 04 Home ----------
export function Home() {
  const { profile, studentId, activeChild } = useAuth();
  const navigate = useNavigate();
  const isParent = profile.role === 'parent';
  const { loading, error, data, reload } = useLoad(
    () => (studentId ? Promise.all([getAcademic(studentId), getAssessment(studentId), getParentResponse(studentId)]) : Promise.resolve(null)),
    [studentId],
  );

  if (profile.role === 'admin') return <Navigate to="/admin" replace />;

  const first = profile.full_name?.split(' ')[0] || 'there';
  const [academic, assessment, parent] = data || [];
  const steps = [
    { label: 'Academic Record', icon: 'school', to: '/academic', done: isAcademicComplete(academic) },
    { label: 'Student Assessment', icon: 'assignment', to: '/assessment', done: isAssessmentComplete(assessment) },
    { label: 'Parent Questionnaire', icon: 'people', to: '/parent-questionnaire', done: isParentComplete(parent) },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <Screen main nav>
      <h1>Hi, {first}</h1>
      {isParent && !studentId ? (
        <>
          <p className="muted">Link your child's account to follow their career guidance and fill the parent questionnaire.</p>
          <LinkChildCard />
        </>
      ) : (
        <>
          <p className="muted">
            {isParent
              ? `You are viewing ${activeChild?.full_name}'s progress. You can fill the parent questionnaire for them.`
              : 'Complete the steps below to get your career recommendations.'}
          </p>
          <ChildSwitcher />
          {error ? (
            <ErrorState text={error} onRetry={reload} />
          ) : loading ? (
            <Skeleton cards={2} />
          ) : (
            <>
              <div className="card tint">
                <div className="row between"><h3>Your progress</h3><span className="match">{doneCount} of 3 steps done</span></div>
                <Progress value={(doneCount / 3) * 100} />
              </div>
              <h2>{isParent ? `${activeChild?.full_name?.split(' ')[0]}'s steps` : 'Your steps'}</h2>
              {steps.map((s) => (
                <ListRow key={s.label} icon={s.icon} label={s.label} status={s.done ? 'Done' : isParent && s.to !== '/parent-questionnaire' ? 'Student' : 'To do'} done={s.done} onClick={() => navigate(s.to)} />
              ))}
              <h2>Optional</h2>
              <ListRow icon="assignment" label="CV & Skills" onClick={() => navigate('/cv')} />
              <ListRow icon="check_circle" label="Old Test Results" onClick={() => navigate('/tests')} />
              <h2>Results & practice</h2>
              <ListRow icon="work" label="Career Recommendations" onClick={() => navigate('/careers')} />
              <ListRow icon="account_balance" label="University Suggestions" onClick={() => navigate('/universities')} />
              <ListRow icon="help" label="Free Mock Tests" onClick={() => navigate('/mock')} />
            </>
          )}
        </>
      )}
    </Screen>
  );
}

// ---------- 05 Academic Record (+ 16 error state for invalid marks) ----------
const toForm = (v) => (v === null || v === undefined ? '' : String(v));
const toNum = (v) => (v === '' || v === null || v === undefined ? null : Number(v));

const LEVELS = { matric: 'Matric (SSC)', inter: 'Intermediate (HSSC)' };
// Common extra subjects offered as one-tap suggestions
const EXTRA_SUBJECTS = ['Statistics', 'Economics', 'Accounting', 'Business Mathematics', 'Principles of Commerce', 'Geography', 'Psychology', 'Pashto'];

// ---- Groups: picking one loads its compulsory + group subjects and the 1100 total ----
const C = (name, total) => ({ name, total, kind: 'compulsory' });
const G = (name, total) => ({ name, total, kind: 'group' });
const MATRIC_COMPULSORY = [C('English', 150), C('Urdu', 150), C('Islamiyat', 100), C('Pakistan Studies', 100), C('Mathematics', 150), C('Tarjuma-tul-Quran', 50)]; // 700
const INTER_COMPULSORY = [C('English', 200), C('Urdu', 200), C('Islamiyat', 50), C('Pakistan Studies', 50)]; // 500
const GROUPS = {
  matric: [
    { key: 'biology', label: 'Science (Biology)', subjects: [...MATRIC_COMPULSORY, G('Physics', 150), G('Chemistry', 150), G('Biology', 100)] },
    { key: 'computer', label: 'Science (Computer Science)', subjects: [...MATRIC_COMPULSORY, G('Physics', 150), G('Chemistry', 150), G('Computer Science', 100)] },
    { key: 'arts', label: 'Arts / Business', subjects: [...MATRIC_COMPULSORY, G('General Science', 150), G('Economics', 150), G('Civics', 100)] },
  ],
  inter: [
    { key: 'premedical', label: 'Pre-Medical', subjects: [...INTER_COMPULSORY, G('Physics', 200), G('Chemistry', 200), G('Biology', 200)] },
    { key: 'preengineering', label: 'Pre-Engineering', subjects: [...INTER_COMPULSORY, G('Mathematics', 200), G('Physics', 200), G('Chemistry', 200)] },
    { key: 'ics', label: 'ICS (Computer Science)', subjects: [...INTER_COMPULSORY, G('Mathematics', 200), G('Physics', 200), G('Computer Science', 200)] },
    { key: 'icom', label: 'I.Com (Business)', subjects: [...INTER_COMPULSORY, G('Accounting', 200), G('Economics', 200), G('Business Mathematics', 200)] },
  ],
};
const groupOf = (level, key) => GROUPS[level].find((g) => g.key === key);

// Intermediate can be 1st year only (Part-I, out of 550) or both years (out of 1100)
const PARTS = { part1: '1st year only (Part-I)', full: 'Both years (Part-I + II)' };
const schemeFor = (level, key, part) => {
  const subjects = groupOf(level, key).subjects;
  if (level !== 'inter' || part !== 'part1') return subjects;
  // Part-I: English 100, Urdu 100, Islamiyat 50 + three group subjects of 100 = 550 (Pakistan Studies is in Part-II)
  return subjects.filter((s) => s.name !== 'Pakistan Studies')
    .map((s) => ({ ...s, total: s.name === 'Islamiyat' ? 50 : s.total / 2 }));
};

// Work out the group from subject names (for saved records and scanned DMCs)
const inferGroup = (level, names) => {
  const has = (n) => names.includes(n);
  if (level === 'matric') return has('Biology') ? 'biology' : has('Computer Science') ? 'computer' : has('Economics') || has('General Science') || has('Civics') ? 'arts' : null;
  if (has('Biology')) return 'premedical';
  if (has('Accounting') || has('Business Mathematics')) return 'icom';
  if (has('Computer Science')) return 'ics';
  if (has('Mathematics') && (has('Physics') || has('Chemistry'))) return 'preengineering';
  return null;
};

// Rows for a group: its subjects (keeping marks already typed) + any extra subjects with marks
const rowsForGroup = (level, key, oldRows = [], part = 'full') => {
  const rows = schemeFor(level, key, part).map((s) => {
    const old = oldRows.find((o) => o.name === s.name);
    return { name: s.name, kind: s.kind, obtained: old?.obtained ?? '', total: String(s.total) };
  });
  // Subjects of the other groups (e.g. Biology when Computer Science is chosen) are dropped
  const otherGroupSubjects = new Set(GROUPS[level].flatMap((x) => x.subjects.map((s) => s.name)));
  const extras = oldRows.filter((o) => o.obtained !== '' && !rows.some((r) => r.name === o.name) && !otherGroupSubjects.has(o.name))
    .map((o) => ({ ...o, kind: 'extra' }));
  return [...rows, ...extras];
};
// The group a subject belongs to at this level, if it is not part of the chosen group
const otherGroupFor = (level, key, name) => GROUPS[level].find((g) => g.key !== key
  && g.subjects.some((s) => s.kind === 'group' && s.name.toLowerCase() === name.toLowerCase())
  && !(groupOf(level, key)?.subjects || []).some((s) => s.name.toLowerCase() === name.toLowerCase()));

// The subject rows for one level, filled with any saved marks
const levelForm = (saved, level, savedTotal) => {
  const mine = saved.filter((s) => (s.level || 'matric') === level)
    .map((s) => ({ name: s.name, obtained: toForm(s.obtained), total: toForm(s.total) }));
  // Inter saved out of ~550, or without Pakistan Studies -> 1st year only
  const part = level === 'inter' && (Number(savedTotal) && Number(savedTotal) <= 600
    || (mine.length && !mine.some((s) => s.name === 'Pakistan Studies'))) ? 'part1' : level === 'inter' && mine.length ? 'full' : 'part1';
  const group = inferGroup(level, mine.map((s) => s.name));
  if (group) return { group, part, subjects: rowsForGroup(level, group, mine, part) };
  // No group yet: show no subjects until the student chooses one
  return { group: null, part, subjects: mine.filter((s) => s.obtained !== '') };
};

// Totals for one level. With a group the total is fixed by the group (e.g. 1100) straight away.
const levelTotals = (lv) => {
  if (!lv.group) {
    const s = sumSubjects(lv.subjects);
    return s ? { ...s, filledAny: true } : null;
  }
  const rows = lv.subjects.filter((s) => s.kind !== 'extra' || s.obtained !== '');
  return {
    obtained: rows.reduce((a, s) => a + (Number(s.obtained) || 0), 0),
    total: rows.reduce((a, s) => a + Number(s.total || 0), 0),
    count: rows.filter((s) => s.obtained !== '').length,
    filledAny: rows.some((s) => s.obtained !== ''),
  };
};

// Adds up the subjects that have marks; null when no subject is filled
const sumSubjects = (rows) => {
  const filled = rows.filter((s) => s.obtained !== '');
  if (!filled.length) return null;
  return {
    obtained: filled.reduce((a, s) => a + Number(s.obtained), 0),
    total: filled.reduce((a, s) => a + Number(s.total || 0), 0),
    count: filled.length,
  };
};

export function AcademicRecord() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const readOnly = profile.role !== 'student';
  const [tab, setTab] = useState('matric');
  const [form, setForm] = useState(null);
  const [invalid, setInvalid] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(null); // { busy, progress, ok, text }
  const [newSub, setNewSub] = useState({ name: '', obtained: '', total: '100' });
  const [addMsg, setAddMsg] = useState(null);
  const { loading, error, data, reload } = useLoad(() => (studentId ? getAcademic(studentId) : Promise.resolve(null)), [studentId]);

  useEffect(() => {
    if (loading || error) return;
    const r = data || {};
    const saved = r.subjects || [];
    setForm({
      matric: { obtained: toForm(r.matric_obtained), total: toForm(r.matric_total ?? 1100), ...levelForm(saved, 'matric', r.matric_total) },
      inter: { obtained: toForm(r.inter_obtained), total: toForm(r.inter_total ?? 1100), ...levelForm(saved, 'inter', r.inter_total) },
    });
    if (r.inter_obtained !== null && r.inter_obtained !== undefined) setTab('inter');
  }, [loading, error, data]);

  if (!studentId) return <Screen title="Academic Record"><EmptyState icon="link" title="No child linked" text="Link your child's account from Home first." action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="Academic Record"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !form) return <Screen title="Academic Record"><Skeleton cards={2} /></Screen>;

  const digits = (v) => String(v).replace(/[^0-9]/g, '');
  const cur = form[tab];
  const sum = levelTotals(cur);
  const shownObtained = sum?.filledAny ? String(sum.obtained) : cur.group ? '' : cur.obtained;
  const shownTotal = sum ? String(sum.total) : cur.total;
  const chooseGroup = (key) => setForm((f) => ({ ...f, [tab]: { ...f[tab], group: key, subjects: rowsForGroup(tab, key, f[tab].subjects, f[tab].part) } }));
  const choosePart = (part) => setForm((f) => ({
    // Part-I and full-year marks are out of different totals, so the subject marks start empty again
    ...f, inter: { ...f.inter, part, subjects: f.inter.group ? rowsForGroup('inter', f.inter.group, f.inter.subjects.map((s) => (s.kind === 'extra' ? s : { ...s, obtained: '' })), part) : f.inter.subjects },
  }));
  const pctNow = percent(shownObtained, shownTotal);
  const bad = (o, t) => o !== '' && t !== '' && Number(o) > Number(t);

  const setSubject = (i, k, v) => setForm((f) => ({
    ...f, [tab]: { ...f[tab], subjects: f[tab].subjects.map((s, j) => (j === i ? { ...s, [k]: digits(v) } : s)) },
  }));
  // Add an extra subject (with its marks) to the current level
  const addSubject = (e) => {
    e.preventDefault();
    const name = newSub.name.trim().replace(/\s+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    if (!name) { setAddMsg({ ok: false, text: 'Type the subject name first.' }); return; }
    const other = cur.group && otherGroupFor(tab, cur.group, name);
    if (other) { setAddMsg({ ok: false, text: `${name} belongs to the ${other.label} group. If that is your group, choose it above instead.` }); return; }
    if (newSub.total === '' || Number(newSub.total) <= 0) { setAddMsg({ ok: false, text: 'Enter the total marks for this subject (e.g. 100).' }); return; }
    if (newSub.obtained !== '' && Number(newSub.obtained) > Number(newSub.total)) { setAddMsg({ ok: false, text: 'Obtained marks cannot be more than total marks.' }); return; }
    const existing = cur.subjects.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
    setForm((f) => {
      const rows = f[tab].subjects.map((s) => ({ ...s }));
      if (existing >= 0) rows[existing] = { ...rows[existing], obtained: newSub.obtained || rows[existing].obtained, total: rows[existing].kind && rows[existing].kind !== 'extra' ? rows[existing].total : newSub.total };
      else rows.push({ name, obtained: newSub.obtained, total: newSub.total, kind: 'extra' });
      return { ...f, [tab]: { ...f[tab], subjects: rows } };
    });
    let text = `${name} added to ${LEVELS[tab]}.`;
    if (existing >= 0) text = `${name} was already in the list, so its marks were updated.`;
    else if (newSub.obtained === '') text = `${name} added. Enter its obtained marks in the table above, otherwise it will not be saved.`;
    setAddMsg({ ok: true, text });
    setNewSub({ name: '', obtained: '', total: '100' });
  };

  // AI: read marks from a photo of the DMC
  const onScan = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScan({ busy: true, progress: 0, text: 'Reading your DMC…' });
    try {
      const r = await readDmc(file, (p, label) => setScan({ busy: true, progress: p, text: label || `Reading… ${p}%` }));
      if (!r.is_marks_certificate || (!r.subjects.length && r.total_obtained === null)) {
        setScan({
          ok: false,
          raw: r.rawText,
          text: r.source === 'ai'
            ? "We couldn't find marks on this photo. Take a clear, straight photo of the whole DMC, or type the marks below."
            : "The free scanner couldn't read the marks on this photo. Retake it flat, straight and in good light (fill the screen with the marks table), or type the marks below. The AI scanner reads difficult photos much better — see GUIDE.md Part 11 to switch it on.",
        });
        return;
      }
      const level = r.level === 'matric' || r.level === 'inter' ? r.level : tab;
      setForm((f) => {
        let base = f[level];
        // No group chosen yet? Work it out from the scanned subjects (e.g. Biology -> Pre-Medical)
        // Inter DMC with ~1100 total or 200-mark subjects = both years; otherwise 1st year only
        if (level === 'inter') {
          const part = (r.total_max || 0) > 700 || r.subjects.some((s) => s.total >= 150) ? 'full' : 'part1';
          if (part !== base.part) base = { ...base, part, subjects: base.group ? rowsForGroup(level, base.group, base.subjects, part) : base.subjects };
        }
        const guessed = !base.group && inferGroup(level, r.subjects.map((s) => s.name));
        if (guessed) base = { ...base, group: guessed, subjects: rowsForGroup(level, guessed, base.subjects, base.part) };
        const rows = base.subjects.map((s) => ({ ...s }));
        for (const sub of r.subjects) {
          const row = rows.find((s) => s.name.toLowerCase() === sub.name.toLowerCase());
          if (row) { row.obtained = String(sub.obtained); if (!row.kind || row.kind === 'extra') row.total = String(sub.total); }
          else rows.push({ name: sub.name, obtained: String(sub.obtained), total: String(sub.total), kind: base.group ? 'extra' : undefined });
        }
        const next = { ...base, subjects: rows };
        if (r.total_obtained !== null) next.obtained = String(r.total_obtained);
        if (r.total_max !== null) next.total = String(r.total_max);
        return { ...f, [level]: next };
      });
      setTab(level);
      const filled = sumSubjects(r.subjects.map((s) => ({ obtained: String(s.obtained), total: String(s.total) })));
      const mismatch = filled && r.total_obtained !== null && filled.obtained !== r.total_obtained
        ? ` Note: the subjects add up to ${filled.obtained}, but the DMC total says ${r.total_obtained} — a subject may be missing.` : '';
      setScan({
        ok: true,
        text: `${r.source === 'ai' ? 'AI read' : 'Read'} ${r.subjects.length} subject${r.subjects.length === 1 ? '' : 's'} from your ${LEVELS[level]} DMC.${r.source === 'ai' ? '' : ' (Basic text reading was used, so check each number carefully.)'} Please check the marks, then tap Save.${mismatch}`,
      });
    } catch (err) {
      setScan({ ok: false, text: err.message || 'Could not read the photo. Please type the marks instead.' });
    }
  };

  const levelResult = (lv) => {
    const s = levelTotals(form[lv]);
    if (s?.filledAny) return { obtained: s.obtained, total: s.total };
    return { obtained: form[lv].group ? null : toNum(form[lv].obtained), total: s ? s.total : toNum(form[lv].total) };
  };

  const save = async () => {
    setSaveError('');
    // With a group, every compulsory and group subject needs marks
    for (const lv of ['matric', 'inter']) {
      const L = form[lv];
      if (!L.group || !levelTotals(L)?.filledAny) continue;
      const missing = L.subjects.filter((s) => s.kind !== 'extra' && s.obtained === '').map((s) => s.name);
      if (missing.length) {
        setTab(lv);
        setSaveError(`Enter marks for all ${LEVELS[lv]} subjects. Missing: ${missing.join(', ')}.`);
        return;
      }
    }
    const problems = [];
    for (const lv of ['matric', 'inter']) {
      const res = levelResult(lv);
      if (res.obtained !== null && res.total !== null && res.obtained > res.total) problems.push(lv === 'matric' ? 'Matric' : 'Intermediate');
      form[lv].subjects.forEach((s) => bad(s.obtained, s.total) && problems.push(`${s.name} (${lv === 'matric' ? 'Matric' : 'Inter'})`));
    }
    if (problems.length) { setInvalid(problems); return; }
    const m = levelResult('matric');
    const i = levelResult('inter');
    if (m.obtained === null && i.obtained === null) { setSaveError('Enter your marks for Matric or Intermediate (or scan your DMC).'); return; }
    setBusy(true);
    try {
      await saveAcademic(studentId, {
        matric_obtained: m.obtained, matric_total: m.obtained === null ? toNum(form.matric.total) : m.total,
        inter_obtained: i.obtained, inter_total: i.obtained === null ? toNum(form.inter.total) : i.total,
        subjects: ['matric', 'inter'].flatMap((lv) => form[lv].subjects
          .filter((s) => s.obtained !== '')
          .map((s) => ({ name: s.name, obtained: Number(s.obtained), total: Number(s.total || 100), level: lv }))),
      });
      navigate('/assessment');
    } catch (e) { setSaveError(e.message); } finally { setBusy(false); }
  };

  // Figma screen 16 – Error State: invalid marks
  if (invalid) {
    return (
      <Screen title="Academic Record">
        <ErrorState
          title="Invalid input!"
          text={`Obtained marks cannot be more than total marks (${invalid.join(', ')}). Please enter valid marks (e.g. 800 / 1100).`}
          onRetry={() => setInvalid(null)}
          secondary="Go to Home"
          onSecondary={() => navigate('/home')}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Academic Record">
      {readOnly && <InfoBox icon="people">Only the student can edit these marks. You are viewing them.</InfoBox>}

      {!readOnly && (
        <div className="card tint">
          <div className="row">
            <Badge icon="assignment" size={44} tone="white" />
            <div className="grow"><h3>Scan your DMC with AI</h3><p className="muted small">Take or choose a clear photo of your marks certificate and the marks are filled in for you.</p></div>
          </div>
          <div className="two-col">
            <label className={`btn btn-primary${scan?.busy ? ' disabled' : ''}`}>
              <Icon name="search" size={20} />{scan?.busy ? 'Reading…' : 'Take Photo'}
              <input type="file" accept="image/*" capture="environment" onChange={onScan} disabled={scan?.busy} hidden />
            </label>
            <label className={`btn btn-secondary${scan?.busy ? ' disabled' : ''}`}>
              <Icon name="add" size={20} />Upload Photo / PDF
              <input type="file" accept="image/*,application/pdf" onChange={onScan} disabled={scan?.busy} hidden />
            </label>
          </div>
          <p className="muted small">Tip: lay the DMC flat in good light, hold the phone straight above it so the whole marks table fills the screen, and avoid shadows and glare.</p>
          {scan?.busy && <Progress value={scan.progress || 10} />}
          {scan?.text && <p className="small" style={{ color: scan.ok === false ? '#D32F2F' : '#0D2B5E' }}>{scan.text}</p>}
          {scan?.raw && (
            <details className="small">
              <summary>Show what the scanner could read</summary>
              <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, maxHeight: 160, overflow: 'auto', background: '#fff', padding: 8, borderRadius: 8 }}>{scan.raw}</pre>
            </details>
          )}
        </div>
      )}

      <div className="row-wrap">
        {Object.entries(LEVELS).map(([k, l]) => <Chip key={k} selected={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}
      </div>
      {tab === 'inter' && (
        <InfoBox icon="error">
          Fill Intermediate (HSSC) only if you have already given your <b>1st-year (Part-I)</b> exam. If you have only passed Matric, leave this part empty — your Matric marks are enough.
        </InfoBox>
      )}
      <div className="card">
        <h2>{tab === 'matric' ? 'Matric' : 'Intermediate'} — your group</h2>
        {tab === 'inter' && (
          <div className="stack-sm">
            <span className="field-label">Which result do you have?</span>
            <div className="row-wrap">
              {Object.entries(PARTS).map(([k, l]) => <Chip key={k} selected={cur.part === k} onClick={() => !readOnly && choosePart(k)}>{l}</Chip>)}
            </div>
          </div>
        )}
        <div className="row-wrap">
          {GROUPS[tab].map((g) => (
            <Chip key={g.key} selected={cur.group === g.key} onClick={() => !readOnly && chooseGroup(g.key)}>{g.label}</Chip>
          ))}
        </div>
        <p className="muted small">
          {cur.group
            ? `${groupOf(tab, cur.group).label}: your subjects are listed below. Total marks: ${shownTotal}.`
            : 'Choose your group to load your subjects and total marks automatically.'}
        </p>
        {cur.group && (
          <div className="row"><Progress value={sum?.filledAny ? (pctNow || 0) : 0} /><b className="match">{sum?.filledAny && pctNow !== null ? `${pctNow}%` : '—'}</b></div>
        )}
      </div>

      {(cur.group || cur.subjects.length > 0) && (<>
      <h2>Subject-wise marks</h2>
      <div className="card flat" style={{ padding: '8px 16px' }}>
        <table className="table">
          <thead><tr><th>Subject</th><th style={{ textAlign: 'center' }}>Obtained</th><th style={{ textAlign: 'center' }}>Total</th></tr></thead>
          <tbody>
            {cur.subjects.map((s, i) => (
              <Fragment key={s.name}>
                {cur.group && s.kind !== cur.subjects[i - 1]?.kind && (
                  <tr><td colSpan={3} className="label-caps" style={{ paddingTop: 14 }}>
                    {{ compulsory: 'Compulsory subjects', group: 'Group subjects', extra: 'Extra subjects' }[s.kind]}
                  </td></tr>
                )}
                <tr>
                  <td style={{ paddingTop: 14 }}>{s.name}</td>
                  <td style={{ textAlign: 'center' }}><input className={bad(s.obtained, s.total) ? 'bad' : ''} inputMode="numeric" value={s.obtained} onChange={(e) => setSubject(i, 'obtained', e.target.value)} placeholder="—" disabled={readOnly} aria-label={`${s.name} obtained`} /></td>
                  <td style={{ textAlign: 'center' }}><input inputMode="numeric" value={s.total} onChange={(e) => setSubject(i, 'total', e.target.value)} disabled={readOnly} readOnly={Boolean(cur.group) && s.kind !== 'extra'} aria-label={`${s.name} total`} /></td>
                </tr>
              </Fragment>
            ))}
            {sum && (
              <tr>
                <td style={{ paddingTop: 10 }}><b>Total</b></td>
                <td style={{ textAlign: 'center', paddingTop: 10 }}><b>{sum.obtained}</b></td>
                <td style={{ textAlign: 'center', paddingTop: 10 }}><b>{sum.total}</b></td>
              </tr>
            )}
          </tbody>
        </table>
        {!readOnly && (
          <form className="stack-sm" style={{ padding: '12px 0 8px', borderTop: '1px solid rgba(95,107,122,.15)', marginTop: 4 }} onSubmit={addSubject}>
            <h3>Add an extra subject</h3>
            <div className="row-wrap">
              {EXTRA_SUBJECTS.filter((x) => !cur.subjects.some((s) => s.name === x)).map((x) => (
                <Chip key={x} selected={newSub.name === x} onClick={() => { setNewSub({ ...newSub, name: x }); setAddMsg(null); }}>{x}</Chip>
              ))}
            </div>
            <Field label="Subject name"><input value={newSub.name} onChange={(e) => { setNewSub({ ...newSub, name: e.target.value }); setAddMsg(null); }} placeholder="e.g. Statistics" aria-label="New subject name" /></Field>
            <div className="two-col">
              <Field label="Obtained"><input inputMode="numeric" value={newSub.obtained} onChange={(e) => setNewSub({ ...newSub, obtained: digits(e.target.value) })} placeholder="e.g. 78" aria-label="New subject obtained marks" /></Field>
              <Field label="Total"><input inputMode="numeric" value={newSub.total} onChange={(e) => setNewSub({ ...newSub, total: digits(e.target.value) })} placeholder="100" aria-label="New subject total marks" /></Field>
            </div>
            {addMsg && <p className="small" style={{ color: addMsg.ok ? '#2E7D32' : '#D32F2F' }}>{addMsg.text}</p>}
            <p className="muted small">To remove an added subject, clear its obtained marks in the table and save.</p>
            <Button type="submit" variant="secondary"><Icon name="add" size={18} />Add Subject</Button>
          </form>
        )}
      </div>
      </>)}
      <InfoBox>Your academic performance helps us suggest suitable career options.</InfoBox>
      {saveError && <InfoBox icon="error" tone="error">{saveError}</InfoBox>}
      {!readOnly && <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save & Continue'}</Button>}
    </Screen>
  );
}

// ---------- 06 Student Assessment ----------
export function Assessment() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const [answers, setAnswers] = useState(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const { loading, error, data, reload } = useLoad(() => (studentId ? getAssessment(studentId) : Promise.resolve(null)), [studentId]);

  useEffect(() => {
    if (loading || error) return;
    const a = data?.answers || {};
    setAnswers(a);
    const firstOpen = QUESTIONS.findIndex((q) => !a[q.id]);
    setIndex(firstOpen === -1 ? 0 : firstOpen);
  }, [loading, error, data]);

  if (profile.role !== 'student') {
    return (
      <Screen title="Student Assessment">
        <EmptyState icon="assignment" title={data?.completed ? 'Assessment completed' : 'Waiting for your child'}
          text={data?.completed ? 'Your child has finished the career assessment.' : 'Only the student can take the assessment. It will show as done on Home once they finish.'}
          action="Go to Home" onAction={() => navigate('/home')} />
      </Screen>
    );
  }
  if (error) return <Screen title="Student Assessment"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !answers) return <Screen title="Student Assessment"><Skeleton cards={1} /></Screen>;

  const q = QUESTIONS[index];
  const answered = QUESTIONS.filter((x) => answers[x.id]).length;
  const last = index === QUESTIONS.length - 1;

  const next = async () => {
    setSaveError(''); setBusy(true);
    try {
      const complete = QUESTIONS.every((x) => answers[x.id]);
      await saveAssessment(studentId, answers, last && complete);
      if (last && complete) navigate('/done');
      else if (last) setIndex(QUESTIONS.findIndex((x) => !answers[x.id]));
      else setIndex(index + 1);
    } catch (e) { setSaveError(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen title="Student Assessment">
      <div className="row between"><h3>Question {index + 1} of {QUESTIONS.length}</h3><span className="muted small">{QUESTIONS.length - answered} remaining</span></div>
      <Progress value={(answered / QUESTIONS.length) * 100} />
      <div className="card">
        <h2>{q.text}</h2>
        <p className="muted">Choose one answer. There are no right or wrong answers.</p>
        {q.options.map(([tag, label]) => {
          const sel = answers[q.id] === tag;
          return (
            <button type="button" key={tag} className={`option${sel ? ' selected' : ''}`} onClick={() => setAnswers({ ...answers, [q.id]: tag })}>
              {sel ? <Icon name="check_circle" size={20} /> : <span className="radio" />}
              {label}
            </button>
          );
        })}
      </div>
      {saveError && <InfoBox icon="error" tone="error">{saveError}</InfoBox>}
      <div className="spacer" />
      <div className="two-col">
        <Button variant="secondary" onClick={() => setIndex(index - 1)} disabled={index === 0}>Previous</Button>
        <Button onClick={next} disabled={!answers[q.id] || busy}>{last ? 'Submit' : 'Next'}</Button>
      </div>
    </Screen>
  );
}

// ---------- 07 Parent Questionnaire ----------
export function ParentQuestionnaire() {
  const { profile, studentId, activeChild } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const { loading, error, data, reload } = useLoad(() => (studentId ? getParentResponse(studentId) : Promise.resolve(null)), [studentId]);

  useEffect(() => {
    if (loading || error) return;
    const r = data || {};
    setForm({
      preferred_fields: r.preferred_fields || [],
      monthly_budget: r.monthly_budget || '',
      preferred_city: r.preferred_city || '',
      hostel_needed: r.hostel_needed ?? null,
      max_fee: toForm(r.max_fee),
      notes: r.notes || '',
    });
  }, [loading, error, data]);

  if (!studentId) return <Screen title="Parent Questionnaire"><EmptyState icon="link" title="No child linked" text="Link your child's account from Home first." action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="Parent Questionnaire"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !form) return <Screen title="Parent Questionnaire"><Skeleton cards={2} /></Screen>;

  const toggleField = (f) => setForm((s) => ({
    ...s, preferred_fields: s.preferred_fields.includes(f) ? s.preferred_fields.filter((x) => x !== f) : [...s.preferred_fields, f],
  }));
  const child = profile.role === 'parent' ? activeChild?.full_name?.split(' ')[0] || 'your child' : 'your child';

  const submit = async (e) => {
    e.preventDefault();
    if (!form.preferred_fields.length) { setSaveError('Please choose at least one field in question 1.'); return; }
    setSaveError(''); setBusy(true);
    try {
      await saveParentResponse(studentId, profile.id, { ...form, max_fee: toNum(form.max_fee) });
      navigate('/done');
    } catch (err) { setSaveError(err.message); } finally { setBusy(false); }
  };

  return (
    <Screen title="Parent Questionnaire">
      <form className="stack" onSubmit={submit}>
        <InfoBox icon="people">Parents guide, the student decides. Your answers are one input to the recommendations.</InfoBox>
        {profile.role === 'student' && <p className="muted small">Ask your parent to fill this with you, or let them link their own account using your code from Profile.</p>}
        <div className="stack-sm">
          <span className="field-label">1. Which fields do you think suit {child}?</span>
          <div className="row-wrap">{Object.entries(FIELDS).map(([k, v]) => <Chip key={k} selected={form.preferred_fields.includes(k)} onClick={() => toggleField(k)}>{v}</Chip>)}</div>
        </div>
        <Field label="2. Monthly education budget" trailing={<Icon name="chevron_right" color="#5F6B7A" style={{ transform: 'rotate(90deg)' }} />}>
          <select value={form.monthly_budget} onChange={(e) => setForm({ ...form, monthly_budget: e.target.value })}>
            <option value="">Select a budget</option>{BUDGETS.map((b) => <option key={b}>{b}</option>)}
          </select>
        </Field>
        <Field label="3. Preferred university city" trailing={<Icon name="chevron_right" color="#5F6B7A" style={{ transform: 'rotate(90deg)' }} />}>
          <select value={form.preferred_city} onChange={(e) => setForm({ ...form, preferred_city: e.target.value })}>
            <option value="">Select a city</option>{CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <div className="stack-sm">
          <span className="field-label">4. Will {child} need a hostel?</span>
          <div className="row-wrap">
            <Chip selected={form.hostel_needed === true} onClick={() => setForm({ ...form, hostel_needed: true })}>Yes</Chip>
            <Chip selected={form.hostel_needed === false} onClick={() => setForm({ ...form, hostel_needed: false })}>No</Chip>
          </div>
        </div>
        <Field label="5. Maximum yearly fee you can afford (PKR)">
          <input inputMode="numeric" value={form.max_fee} onChange={(e) => setForm({ ...form, max_fee: e.target.value.replace(/[^0-9]/g, '') })} placeholder="e.g. 300000" />
        </Field>
        <Field label="6. Anything else? (optional)">
          <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. We prefer a university close to home." />
        </Field>
        {saveError && <InfoBox icon="error" tone="error">{saveError}</InfoBox>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Submit Answers'}</Button>
      </form>
    </Screen>
  );
}

// ---------- 18 Confirmation – All set ----------
export function Done() {
  const { studentId } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data } = useLoad(() => (studentId ? getStudentBundle(studentId) : Promise.resolve(null)), [studentId, params.toString()]);
  const items = data
    ? [['Academic record saved', isAcademicComplete(data.academic)], ['Student assessment completed', isAssessmentComplete(data.assessment)], ['Parent questionnaire submitted', isParentComplete(data.parent)]]
    : [];
  const allDone = items.length && items.every(([, ok]) => ok);
  return (
    <Screen title="All set" back={false}>
      <div className="spacer" />
      <div className="state" style={{ margin: 0 }}>
        <Badge icon="check_circle" size={112} />
        <h1>{allDone ? 'All set!' : 'Saved!'}</h1>
        <p className="muted">{allDone ? 'Your information has been submitted and your career recommendations are ready.' : 'Your answers were saved. Finish the remaining steps for the best recommendations.'}</p>
      </div>
      <div className="card tint">
        {items.map(([t, ok]) => (
          <div className="row" key={t}><Icon name={ok ? 'check_circle' : 'error'} size={20} color={ok ? '#1565C0' : '#5F6B7A'} /><span className="muted" style={{ color: ok ? '#0D2B5E' : undefined }}>{t}</span></div>
        ))}
      </div>
      <div className="spacer" />
      <Button onClick={() => navigate('/careers')}>View Recommendations</Button>
      <Button variant="secondary" onClick={() => navigate('/home')}>Go to Dashboard</Button>
    </Screen>
  );
}
