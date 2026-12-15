// Home, Academic Record, Assessment, Parent Questionnaire, Confirmation (Figma 04–07, 16, 18)
import { Fragment, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import {
  getAcademic, saveAcademic, getAssessment, saveAssessment, getParentResponse, saveParentResponse,
  getStudentBundle, getQuestions, linkChild, useLoad,
} from '../lib/data';
import {
  QUESTIONS, FIELDS, DEFAULT_SUBJECTS, CITIES, BUDGETS, percent, formatPKR,
  isAcademicComplete, isAssessmentComplete, isParentComplete,
} from '../lib/recommend';
import {
  Screen, Button, Field, Chip, Icon, Badge, InfoBox, Progress, ErrorState, EmptyState, Skeleton, useUI,
} from '../components/ui';
import DmcScanner from '../components/DmcScanner';
import { checkRow, validateRows } from '../lib/marks';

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
      <div className="row"><Badge icon="link" size={40} tone="white" /><h2>Link your child</h2></div>
      <p className="muted">Ask your child to open <b>Profile</b> in their CareerPath app and share their private link code with you.</p>
      <Field label="Child's link code" hint="6 or 8 letters/numbers. After 5 wrong tries, linking is paused for an hour."><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))} placeholder="e.g. 7F3A9C2B" maxLength={8} autoCapitalize="characters" autoComplete="off" required /></Field>
      {msg && <InfoBox tone={msg.ok ? 'success' : 'error'}>{msg.text}</InfoBox>}
      <Button type="submit" disabled={code.length < 6} loading={busy}>{busy ? 'Linking…' : 'Link child'}</Button>
    </form>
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
    // a subject that already has marks keeps its own total (boards differ, e.g. Biology 150 vs 100);
    // otherwise the group's usual total is used
    const keep = old && old.obtained !== '' && Number(old.total) > 0;
    return { name: s.name, kind: s.kind, obtained: old?.obtained ?? '', total: keep ? String(old.total) : String(s.total) };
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
const levelForm = (saved, level, savedTotal, fromDmc = false) => {
  const mine = saved.filter((s) => (s.level || 'matric') === level)
    .map((s) => ({ name: s.name, obtained: toForm(s.obtained), total: toForm(s.total) }));
  // Inter saved out of ~550, or without Pakistan Studies -> 1st year only
  const part = level === 'inter' && (Number(savedTotal) && Number(savedTotal) <= 600
    || (mine.length && !mine.some((s) => s.name === 'Pakistan Studies'))) ? 'part1' : level === 'inter' && mine.length ? 'full' : 'part1';
  const group = inferGroup(level, mine.map((s) => s.name));
  // marks from a confirmed DMC: show exactly the DMC's subjects (no empty template rows to fill)
  if (group && fromDmc) return { group, part, subjects: rowsForGroup(level, group, mine, part).filter((r) => mine.some((m) => m.name === r.name)) };
  if (group) return { group, part, subjects: rowsForGroup(level, group, mine, part) };
  // No group yet: show no subjects until the student chooses one
  return { group: null, part, subjects: mine.filter((s) => s.obtained !== '') };
};

// Totals for one level. With a group the total is fixed by the group (e.g. 1100) straight away.
// Missing marks are never counted as zero and invalid rows (obtained > total) are left out,
// so the live percentage only uses subjects that are entered and valid.
const levelTotals = (lv) => {
  if (!lv.group) {
    const s = sumSubjects(lv.subjects);
    return s ? { ...s, fullTotal: s.total, rows: s.count, filledAny: true } : null;
  }
  const rows = lv.subjects.filter((s) => s.kind !== 'extra' || s.obtained !== '');
  const counted = rows.filter((s) => s.obtained !== '' && checkRow(s).status === 'valid');
  return {
    obtained: counted.reduce((a, s) => a + Number(s.obtained), 0),
    total: counted.reduce((a, s) => a + Number(s.total || 0), 0),
    fullTotal: rows.reduce((a, s) => a + Number(s.total || 0), 0),
    count: counted.length,
    rows: rows.length,
    filledAny: rows.some((s) => s.obtained !== ''),
  };
};

// Adds up the subjects that have marks; null when no subject is filled
const sumSubjects = (rows) => {
  const filled = rows.filter((s) => s.obtained !== '' && checkRow(s).status === 'valid');
  if (!filled.length) return null;
  return {
    obtained: filled.reduce((a, s) => a + Number(s.obtained), 0),
    total: filled.reduce((a, s) => a + Number(s.total || 0), 0),
    count: filled.length,
  };
};

// A level's form rebuilt from a confirmed DMC: the DMC is the full list for that level, so its group comes
// from the DMC's subjects and marks typed earlier for that level are not kept.
const scannedLevel = (lv, level, subjects) => {
  let base = lv;
  // Inter DMC with ~1100 total or 200-mark subjects = both years; otherwise 1st year only
  if (level === 'inter') {
    const part = subjects.reduce((a, x) => a + x.total, 0) > 700 || subjects.some((x) => x.total >= 150) ? 'full' : 'part1';
    if (part !== base.part) base = { ...base, part, subjects: base.group ? rowsForGroup(level, base.group, base.subjects, part) : base.subjects };
  }
  // The DMC is the full list for this level: the group comes from its subjects, and old marks are not kept
  const guessed = inferGroup(level, subjects.map((x) => x.name));
  if (guessed && guessed !== base.group) base = { ...base, group: guessed, subjects: rowsForGroup(level, guessed, [], base.part) };
  const onDmc = (x) => subjects.some((sub) => sub.name.toLowerCase() === x.name.toLowerCase());
  // only the DMC's subjects: a group subject the DMC does not have (e.g. a newer compulsory subject) is
  // left out instead of showing as an empty row the student would be asked to fill
  const rows = base.subjects.filter(onDmc).map((x) => ({ ...x, obtained: '' }));
  for (const sub of subjects) {
    const row = rows.find((x) => x.name.toLowerCase() === sub.name.toLowerCase());
    if (row) { row.obtained = String(sub.obtained); row.total = String(sub.total); }
    else rows.push({ name: sub.name, obtained: String(sub.obtained), total: String(sub.total), kind: base.group ? 'extra' : undefined });
  }
  return { ...base, subjects: rows };
};

export function AcademicRecord() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const { toast, confirm } = useUI();
  const readOnly = profile.role !== 'student';
  const [savedRec, setSavedRec] = useState({}); // what is in the database now
  const [scanDone, setScanDone] = useState(null); // last confirmed scan: shown as a banner
  const [dirty, setDirty] = useState(false); // typed changes not saved yet
  const [tab, setTab] = useState('matric');
  const [form, setForm] = useState(null);
  const [invalid, setInvalid] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dmc, setDmc] = useState({}); // confirmed exam details per level, from the scanner
  const [newSub, setNewSub] = useState({ name: '', obtained: '', total: '100' });
  const [addMsg, setAddMsg] = useState(null);
  const { loading, error, data, reload } = useLoad(() => (studentId ? getAcademic(studentId) : Promise.resolve(null)), [studentId]);

  useEffect(() => {
    if (loading || error) return;
    const r = data || {};
    const saved = r.subjects || [];
    setForm({
      matric: { obtained: toForm(r.matric_obtained), total: toForm(r.matric_total ?? 1100), ...levelForm(saved, 'matric', r.matric_total, Boolean(r.dmc_details?.matric?.confirmed_at)) },
      inter: { obtained: toForm(r.inter_obtained), total: toForm(r.inter_total ?? 1100), ...levelForm(saved, 'inter', r.inter_total, Boolean(r.dmc_details?.inter?.confirmed_at)) },
    });
    setDmc(r.dmc_details || {});
    setSavedRec(r);
    setDirty(false);
    if (r.inter_obtained !== null && r.inter_obtained !== undefined) setTab('inter');
  }, [loading, error, data]);

  if (!studentId) return <Screen title="Academic records"><EmptyState icon="link" title="No child linked" text="Link your child's account from Home first." action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="Academic records"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !form) return <Screen title="Academic records"><Skeleton cards={2} /></Screen>;

  const digits = (v) => String(v).replace(/[^0-9]/g, '');
  const cur = form[tab];
  const sum = levelTotals(cur);
  const shownObtained = sum?.filledAny ? String(sum.obtained) : cur.group ? '' : cur.obtained;
  const shownTotal = sum ? String(sum.fullTotal) : cur.total;
  const chooseGroup = (key) => setDirty(true) || setForm((f) => ({ ...f, [tab]: { ...f[tab], group: key, subjects: rowsForGroup(tab, key, f[tab].subjects, f[tab].part) } }));
  const choosePart = (part) => setDirty(true) || setForm((f) => ({
    // Part-I and full-year marks are out of different totals, so the subject marks start empty again
    ...f, inter: { ...f.inter, part, subjects: f.inter.group ? rowsForGroup('inter', f.inter.group, f.inter.subjects.map((s) => (s.kind === 'extra' ? s : { ...s, obtained: '' })), part) : f.inter.subjects },
  }));
  const pctNow = sum?.count ? percent(sum.obtained, sum.total) : null;
  const bad = (o, t) => o !== '' && t !== '' && Number(o) > Number(t);

  const setSubject = (i, k, v) => setDirty(true) || setForm((f) => ({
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
    setDirty(true);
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

  // Marks the student confirmed in the DMC scanner's review screen. They fill the form;
  // they are saved only when the student presses Save.
  // Marks the student confirmed in the DMC scanner's review screen. They replace that level's marks in
  // the form and are saved for that level straight away (the other level is not touched), so the scanner
  // and this page always show the same academic record. Saved marks are only replaced after asking.
  const applyScan = async ({ level, subjects, details }) => {
    const hadSaved = (savedRec.subjects || []).some((x) => (x.level || 'matric') === level) || savedRec[`${level}_obtained`] != null;
    if (hadSaved) {
      const ok = await confirm({
        title: `Replace your saved ${LEVELS[level]} marks?`,
        text: `Your saved ${LEVELS[level]} marks will be replaced by the ${subjects.length} subjects you just confirmed. Your ${LEVELS[level === 'matric' ? 'inter' : 'matric']} marks are not changed.`,
        confirmLabel: 'Replace marks',
      });
      if (!ok) return false;
    }
    const lvForm = scannedLevel(form[level], level, subjects);
    const nextDmc = { ...dmc, [level]: details };
    setForm((f) => ({ ...f, [level]: lvForm }));
    setDmc(nextDmc);
    setTab(level);
    setSaveError('');
    const t = levelTotals(lvForm);
    const rows = lvForm.subjects.filter((x) => x.obtained !== '' && checkRow(x).status === 'valid')
      .map((x) => ({ name: x.name, obtained: Number(x.obtained), total: Number(x.total), level }));
    const record = {
      [`${level}_obtained`]: t.obtained,
      [`${level}_total`]: t.total,
      subjects: [...(savedRec.subjects || []).filter((x) => (x.level || 'matric') !== level), ...rows],
      dmc_details: { ...(savedRec.dmc_details || {}), [level]: details },
    };
    try {
      await saveAcademic(studentId, record);
      setSavedRec((r) => ({ ...r, ...record }));
      setScanDone({ level, count: rows.length, obtained: t.obtained, total: t.total, saved: true });
      toast(`Your scanned marks have been transferred to your ${LEVELS[level]} record and saved.`, 'success');
    } catch (e) {
      setScanDone({ level, count: rows.length, obtained: t.obtained, total: t.total, saved: false });
      setSaveError(`Your scanned marks were filled in below but could not be saved yet: ${e.message}. Press Save to try again.`);
    }
    setTimeout(() => document.getElementById('scan-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return true;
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
      validateRows(form[lv].subjects.filter((s) => s.obtained !== ''))
        .forEach((s) => s.status !== 'valid' && problems.push(`${s.name} (${lv === 'matric' ? 'Matric' : 'Inter'}): ${s.errors[0]}`));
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
          .map((s) => ({ name: s.name, obtained: Number(s.obtained), total: Number(s.total), level: lv }))),
        dmc_details: dmc,
      });
      setDirty(false);
      navigate('/assessment');
    } catch (e) { setSaveError(e.message); } finally { setBusy(false); }
  };

  // Figma screen 16 – Error State: invalid marks
  if (invalid) {
    return (
      <Screen title="Academic records">
        <ErrorState
          title="Invalid input!"
          text={`Some marks are not valid: ${invalid.join('; ').replace(/\.$/, '')}. Obtained marks must be between 0 and the total marks.`}
          onRetry={() => setInvalid(null)}
          secondary="Go to Home"
          onSecondary={() => navigate('/home')}
        />
      </Screen>
    );
  }

  return (
    <Screen title="Academic records" subtitle={readOnly ? 'Your child’s marks (read-only).' : 'Enter your marks subject by subject. Percentages are calculated automatically.'} narrow>
      {readOnly && <InfoBox icon="people">Only the student can edit these marks. You are viewing them.</InfoBox>}

      {!readOnly && (
        <DmcScanner
          defaultLevel={tab}
          onApply={applyScan}
          onManual={() => document.getElementById('marks-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
      )}
      {scanDone && (
        <div id="scan-result" className={`scan-result card ${scanDone.saved ? 'ok' : 'warn'}`}>
          <span className="scan-result-ico"><Icon name={scanDone.saved ? 'check_circle' : 'error'} size={26} /></span>
          <div className="grow">
            <b>{scanDone.saved ? `Your scanned marks have been transferred to your ${LEVELS[scanDone.level]} record.` : `Your scanned marks were filled into ${LEVELS[scanDone.level]} but are not saved yet.`}</b>
            <p className="small muted">
              {scanDone.count} subjects · {scanDone.obtained} / {scanDone.total}
              {scanDone.total ? ` · ${percent(scanDone.obtained, scanDone.total)}%` : ''}
              {scanDone.saved ? ' · Saved — your dashboard and recommendations now use these marks.' : ''}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => { setTab(scanDone.level); setTimeout(() => document.getElementById('marks-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }}>
            View {scanDone.level === 'matric' ? 'Matric' : 'Intermediate'} marks
          </Button>
        </div>
      )}
      {dmc[tab]?.confirmed_at && !(scanDone && scanDone.level === tab) && (
        <InfoBox icon="check_circle" tone="success">
          {LEVELS[tab]} marks were taken from a scanned DMC{dmc[tab].board ? ` (${dmc[tab].board}${dmc[tab].year ? `, ${dmc[tab].year}` : ''})` : ''} and confirmed by you.
          {dmc[tab].printed_total_obtained ? ` Printed total: ${dmc[tab].printed_total_obtained}${dmc[tab].printed_total_max ? ` / ${dmc[tab].printed_total_max}` : ''}.` : ''}
        </InfoBox>
      )}

      <div id="marks-form" />
      <div className="row-wrap">
        {Object.entries(LEVELS).map(([k, l]) => <Chip key={k} selected={tab === k} onClick={() => setTab(k)}>{l}</Chip>)}
        {!readOnly && <span className={`save-state ${dirty ? 'dirty' : 'saved'}`}>{dirty ? 'Unsaved changes' : (savedRec.updated_at || scanDone?.saved) ? 'Saved' : 'Not saved yet'}</span>}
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
                <tr className={bad(s.obtained, s.total) ? 'row-bad' : ''}>
                  <td style={{ paddingTop: 14 }}>
                    {s.name}
                    {s.obtained !== '' && checkRow(s).status !== 'valid' && (
                      <div className="row-err" role="alert">{checkRow(s).errors[0]} Not counted until corrected.</div>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}><input className={bad(s.obtained, s.total) ? 'bad' : ''} inputMode="numeric" value={s.obtained} onChange={(e) => setSubject(i, 'obtained', e.target.value)} placeholder="—" disabled={readOnly} aria-label={`${s.name} obtained`} /></td>
                  <td style={{ textAlign: 'center' }}><input inputMode="numeric" value={s.total} onChange={(e) => setSubject(i, 'total', e.target.value)} disabled={readOnly} readOnly={Boolean(cur.group) && s.kind !== 'extra'} aria-label={`${s.name} total`} /></td>
                </tr>
              </Fragment>
            ))}
            {sum && (
              <tr>
                <td style={{ paddingTop: 10 }}>
                  <b>Total</b>{sum.count < sum.rows && <div className="muted small">{sum.count} of {sum.rows} subjects counted</div>}
                  {sum.count > 0 && <div className="muted small">Unobtained marks: {sum.total - sum.obtained}</div>}
                </td>
                <td style={{ textAlign: 'center', paddingTop: 10 }}><b>{sum.obtained}</b></td>
                <td style={{ textAlign: 'center', paddingTop: 10 }}><b>{sum.total}</b></td>
              </tr>
            )}
          </tbody>
        </table>
        {!readOnly && (
          <form className="stack-sm" style={{ padding: '12px 0 8px', borderTop: '1px solid var(--line-strong)', marginTop: 4 }} onSubmit={addSubject}>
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
            {addMsg && <p className="small" style={{ color: addMsg.ok ? 'var(--green)' : 'var(--red)' }}>{addMsg.text}</p>}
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

// ---------- 06 Career Assessment (questions → review → confirm → save) ----------
const CATEGORY = { interest: 'Interests', subject: 'Subject preference', ambition: 'Career ambitions', problem_solving: 'Problem solving', environment: 'Working environment', skills: 'Strengths', personality: 'Personality', specialisation: 'Specialisation' };

export function Assessment() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const { confirm, toast } = useUI();
  const [answers, setAnswers] = useState(null);
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const { loading, error, data, reload } = useLoad(
    () => (studentId ? Promise.all([getAssessment(studentId), getQuestions()]) : Promise.resolve([null, QUESTIONS])),
    [studentId],
  );
  const [saved, questions] = data || [null, QUESTIONS];

  useEffect(() => {
    if (loading || error) return;
    const a = saved?.answers || {};
    setAnswers(a);
    const firstOpen = questions.findIndex((q) => !a[q.id]);
    setIndex(firstOpen === -1 ? 0 : firstOpen);
    setReview(Boolean(saved?.completed));
  }, [loading, error, data]);

  if (profile.role !== 'student') {
    return (
      <Screen title="Career assessment">
        <EmptyState icon="assignment" title={saved?.completed ? 'Assessment completed' : 'Waiting for your child'}
          text={saved?.completed ? 'Your child has finished the career assessment.' : 'Only the student can take the assessment. It will show as done on the dashboard once they finish.'}
          action="Go to dashboard" onAction={() => navigate('/home')} />
      </Screen>
    );
  }
  if (error) return <Screen title="Career assessment"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !answers) return <Screen title="Career assessment"><Skeleton cards={1} /></Screen>;

  const q = questions[index];
  const answered = questions.filter((x) => answers[x.id]).length;
  const allDone = answered === questions.length;
  const last = index === questions.length - 1;

  // Save quietly as the student goes, so nothing is lost if the app closes
  const persist = async (next, completed = false) => {
    setSaveError('');
    try { await saveAssessment(studentId, next, completed); return true; } catch (e) { setSaveError(e.message); return false; }
  };
  const choose = (tag) => setAnswers({ ...answers, [q.id]: tag });
  const goNext = async () => {
    setBusy(true);
    await persist(answers, false);
    setBusy(false);
    if (last) setReview(true); else setIndex(index + 1);
  };
  const submit = async () => {
    if (!allDone) { setIndex(questions.findIndex((x) => !answers[x.id])); setReview(false); return; }
    const ok = await confirm({ title: 'Submit your assessment?', text: 'Your answers will be used to calculate career recommendations. You can retake the assessment later.', confirmLabel: 'Submit', icon: 'check_circle' });
    if (!ok) return;
    setBusy(true);
    const saved2 = await persist(answers, true);
    setBusy(false);
    if (saved2) { toast('Assessment submitted.'); navigate('/done'); }
  };

  if (review) {
    return (
      <Screen title="Review your answers" subtitle={allDone ? 'Check your answers, change any you like, then submit.' : `${questions.length - answered} question(s) still unanswered.`} narrow>
        <Progress value={(answered / questions.length) * 100} />
        <div className="stack">
          {questions.map((x, i) => {
            const opt = x.options.find(([t]) => t === answers[x.id]);
            return (
              <button key={x.id} type="button" className="list-row" onClick={() => { setIndex(i); setReview(false); }}>
                <span className="step-num" style={{ width: 28, height: 28 }}>{i + 1}</span>
                <span className="grow stack-sm" style={{ gap: 2 }}>
                  <span className="small muted">{x.text}</span>
                  <b style={{ color: opt ? 'var(--ink)' : 'var(--red)' }}>{opt ? opt[1] : 'Not answered'}</b>
                </span>
                <Icon name="edit" size={16} color="var(--subtle)" />
              </button>
            );
          })}
        </div>
        {saveError && <InfoBox tone="error">{saveError}</InfoBox>}
        <div className="two-col">
          <Button variant="secondary" onClick={() => { setIndex(0); setReview(false); }}>Back to questions</Button>
          <Button onClick={submit} loading={busy}>{allDone ? (saved?.completed ? 'Save changes' : 'Submit assessment') : 'Answer remaining'}</Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Career assessment" subtitle="There are no right or wrong answers — choose what fits you best." narrow
      actions={answered > 0 && <Button variant="secondary" size="small" onClick={() => setReview(true)}><Icon name="checklist" size={16} />Review answers</Button>}>
      <div className="stack-sm">
        <div className="row between"><b>Question {index + 1} of {questions.length}</b><span className="small muted">{answered} answered</span></div>
        <Progress value={(answered / questions.length) * 100} />
      </div>
      <div className="card pad-lg">
        <span className="label-caps">{CATEGORY[q.category] || (q.spec ? 'Specialisation' : 'Interests')}</span>
        <h2 style={{ fontSize: 21 }}>{q.text}</h2>
        <div className="stack" style={{ gap: 10, marginTop: 6 }} role="radiogroup" aria-label={q.text}>
          {q.options.map(([tag, label], i) => {
            const sel = answers[q.id] === tag;
            return (
              <button type="button" role="radio" aria-checked={sel} key={tag} className={`option${sel ? ' selected' : ''}`} onClick={() => choose(tag)}>
                <span className="option-key">{String.fromCharCode(65 + i)}</span>
                <span className="grow">{label}</span>
                {sel && <Icon name="check_circle" size={20} />}
              </button>
            );
          })}
        </div>
      </div>
      {saveError && <InfoBox tone="error">{saveError}</InfoBox>}
      <div className="two-col">
        <Button variant="secondary" onClick={() => setIndex(index - 1)} disabled={index === 0}><Icon name="arrow_back" size={16} />Previous</Button>
        <Button onClick={goNext} disabled={!answers[q.id]} loading={busy}>{last ? 'Review answers' : 'Next'}{!last && <Icon name="chevron_right" size={16} />}</Button>
      </div>
    </Screen>
  );
}

// ---------- 07 Parent Questionnaire ----------
// One question card. Defined at module level: a component declared inside the page's render would be a new
// component on every keystroke, so React would rebuild the card and the input would lose focus.
function Question({ n, title, help, error, id, children }) {
  return (
    <div className={`card${error ? ' card-error' : ''}`} id={id}>
      <div className="row row-top"><span className="step-num">{n}</span><div className="grow stack-sm"><h3>{title}</h3>{help && <p className="small muted">{help}</p>}</div></div>
      {children}
      {error && <p className="field-error" role="alert"><Icon name="error" size={14} />{error}</p>}
    </div>
  );
}

const emptyAnswers = () => ({ preferred_fields: [], monthly_budget: '', preferred_city: '', hostel_needed: null, max_fee: '', notes: '' });
const answersFrom = (r) => ({
  preferred_fields: r?.preferred_fields || [], monthly_budget: r?.monthly_budget || '', preferred_city: r?.preferred_city || '',
  hostel_needed: r?.hostel_needed ?? null, max_fee: toForm(r?.max_fee), notes: r?.notes || '',
});
const sameAnswers = (a, b) => JSON.stringify({ ...a, preferred_fields: [...a.preferred_fields].sort() }) === JSON.stringify({ ...b, preferred_fields: [...b.preferred_fields].sort() });
function questionnaireErrors(f) {
  const e = {};
  if (!f.preferred_fields.length) e.fields = 'Choose at least one field.';
  if (f.max_fee && Number(f.max_fee) < 1000) e.max_fee = 'Enter the full yearly amount in PKR, e.g. 300000.';
  if (f.notes.length > 500) e.notes = 'Please keep this under 500 characters.';
  return e;
}

export function ParentQuestionnaire() {
  const { profile, studentId, activeChild } = useAuth();
  const navigate = useNavigate();
  const { toast } = useUI();
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null); // answers as stored in the database
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false); // blocks a second click before React re-renders
  const [tried, setTried] = useState(false);
  const [saveError, setSaveError] = useState('');
  const { loading, error, data, reload } = useLoad(() => (studentId ? getParentResponse(studentId) : Promise.resolve(null)), [studentId]);
  const draftKey = studentId ? `pq-draft:${studentId}` : null;

  // load saved answers; unsaved answers from this session (e.g. after leaving the page) are restored on top
  useEffect(() => {
    if (loading || error) return;
    const fromDb = data ? answersFrom(data) : emptyAnswers();
    let draft = null;
    try { draft = draftKey && JSON.parse(sessionStorage.getItem(draftKey) || 'null'); } catch { draft = null; }
    const useDraft = draft && !sameAnswers({ ...emptyAnswers(), ...draft }, fromDb);
    setSaved(fromDb);
    setForm(useDraft ? { ...emptyAnswers(), ...draft } : fromDb);
    setRestored(Boolean(useDraft));
    setTried(false); setSaveError('');
  }, [loading, error, data, draftKey]);

  // keep a draft while typing, so nothing is lost when moving to another page
  useEffect(() => {
    if (!form || !saved || !draftKey) return;
    try {
      if (sameAnswers(form, saved)) sessionStorage.removeItem(draftKey);
      else sessionStorage.setItem(draftKey, JSON.stringify(form));
    } catch { /* private mode: no draft */ }
  }, [form, saved, draftKey]);

  if (!studentId) return <Screen title="Parent questionnaire"><EmptyState icon="link" title="No child linked" text="Link your child's account from Home first." action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="Parent questionnaire"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !form) return <Screen title="Parent questionnaire"><Skeleton cards={2} /></Screen>;

  const set = (k, v) => setForm((s) => ({ ...s, [k]: v }));
  const toggleField = (f) => setForm((s) => ({
    ...s, preferred_fields: s.preferred_fields.includes(f) ? s.preferred_fields.filter((x) => x !== f) : [...s.preferred_fields, f],
  }));
  const child = activeChild?.full_name?.split(' ')[0] || 'your child';
  const errors = tried ? questionnaireErrors(form) : {};
  const changed = !saved || !sameAnswers(form, saved);
  // a value saved earlier that is no longer in the list is still shown (and kept) instead of looking blank
  const withSaved = (list, v) => (v && !list.includes(v) ? [v, ...list] : list);

  const submit = async (e) => {
    e.preventDefault();
    if (busy || sending.current) return; // no double submit
    setTried(true);
    const errs = questionnaireErrors(form);
    if (Object.keys(errs).length) {
      setSaveError('Please fix the highlighted questions.');
      document.getElementById(errs.fields ? 'q-fields' : errs.max_fee ? 'q-fee' : 'q-notes')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSaveError(''); setBusy(true); sending.current = true;
    try {
      await saveParentResponse(studentId, profile.id, { ...form, notes: form.notes.trim(), max_fee: toNum(form.max_fee) });
      try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ }
      setSaved(form); setRestored(false);
      toast(data ? 'Your answers were updated.' : 'Your answers were saved.');
      navigate('/done');
    } catch (err) {
      setSaveError(`Your answers were not saved: ${err.message}. Please try again.`);
    } finally { setBusy(false); sending.current = false; }
  };

  return (
    <Screen title="Parent questionnaire" subtitle={`Six simple questions about ${child}. Parents guide, the student decides.`} narrow>
      <form className="stack" onSubmit={submit} noValidate>
        {data && !restored && <InfoBox icon="check_circle">You answered this on {new Date(data.updated_at).toLocaleDateString()}. Change anything below and press Update answers.</InfoBox>}
        {restored && <InfoBox tone="warn">Your unsaved answers were restored. Press {data ? 'Update answers' : 'Submit answers'} to save them.</InfoBox>}
        <Question n={1} id="q-fields" title={`Which fields do you think suit ${child}?`} help="Choose one or more. This counts for 10% of each career's match score." error={errors.fields}>
          <div className="row-wrap" role="group" aria-label="Fields">{Object.entries(FIELDS).map(([k, v]) => <Chip key={k} selected={form.preferred_fields.includes(k)} onClick={() => toggleField(k)}>{form.preferred_fields.includes(k) && <Icon name="check" size={14} />}{v}</Chip>)}</div>
        </Question>
        <Question n={2} title="Monthly education budget" help="Used to suggest universities your family can afford.">
          <Field><select value={form.monthly_budget} onChange={(e) => set('monthly_budget', e.target.value)} aria-label="Monthly education budget">
            <option value="">Select a budget</option>{withSaved(BUDGETS, form.monthly_budget).map((b) => <option key={b} value={b}>{b}</option>)}
          </select></Field>
        </Question>
        <Question n={3} title="Preferred university city">
          <Field><select value={form.preferred_city} onChange={(e) => set('preferred_city', e.target.value)} aria-label="Preferred university city">
            <option value="">Select a city</option>{withSaved(CITIES, form.preferred_city).map((c) => <option key={c} value={c}>{c}</option>)}
          </select></Field>
        </Question>
        <Question n={4} title={`Will ${child} need a hostel?`}>
          <div className="row-wrap" role="radiogroup" aria-label="Hostel needed">
            <Chip role="radio" aria-checked={form.hostel_needed === true} selected={form.hostel_needed === true} onClick={() => set('hostel_needed', form.hostel_needed === true ? null : true)}>Yes</Chip>
            <Chip role="radio" aria-checked={form.hostel_needed === false} selected={form.hostel_needed === false} onClick={() => set('hostel_needed', form.hostel_needed === false ? null : false)}>No</Chip>
          </div>
        </Question>
        <Question n={5} id="q-fee" title="Maximum yearly fee you can afford (PKR)" help="Optional. If given, it is used instead of the monthly budget." error={errors.max_fee}>
          <Field><input inputMode="numeric" value={form.max_fee} onChange={(e) => set('max_fee', e.target.value.replace(/[^0-9]/g, '').slice(0, 8))} placeholder="e.g. 300000" aria-label="Maximum yearly fee in PKR" /></Field>
          {form.max_fee && Number(form.max_fee) >= 1000 && <p className="small muted">= {formatPKR(Number(form.max_fee))} per year</p>}
        </Question>
        <Question n={6} id="q-notes" title="Anything else? (optional)" error={errors.notes}>
          <Field><textarea value={form.notes} maxLength={500} onChange={(e) => set('notes', e.target.value)} placeholder="e.g. We prefer a university close to home." aria-label="Other notes" /></Field>
          <p className="small muted">{form.notes.length}/500</p>
        </Question>
        {saveError && <InfoBox tone="error">{saveError}</InfoBox>}
        <Button type="submit" size="lg" loading={busy} disabled={busy || (Boolean(data) && !changed)}>
          {busy ? 'Saving…' : data ? (changed ? 'Update answers' : 'No changes to save') : 'Submit answers'}
        </Button>
      </form>
    </Screen>
  );
}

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
    <Screen title="" back={false} narrow center>
      <div className="state" style={{ margin: 0 }}>
        <Badge icon="check_circle" size={112} />
        <h1>{allDone ? 'All set!' : 'Saved!'}</h1>
        <p className="muted">{allDone ? 'Your information has been submitted and your career recommendations are ready.' : 'Your answers were saved. Finish the remaining steps for the best recommendations.'}</p>
      </div>
      <div className="card tint">
        {items.map(([t, ok]) => (
          <div className="row" key={t}><Icon name={ok ? 'check_circle' : 'clock'} size={20} color={ok ? 'var(--green)' : 'var(--subtle)'} /><span className="muted" style={{ color: ok ? 'var(--ink)' : undefined }}>{t}</span></div>
        ))}
      </div>
      <Button size="lg" onClick={() => navigate('/careers')}>View recommendations</Button>
      <Button variant="secondary" onClick={() => navigate('/home')}>Go to dashboard</Button>
    </Screen>
  );
}
