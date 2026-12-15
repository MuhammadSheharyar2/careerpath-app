// CV & Skills, Old Test Results, Free Mock Tests
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getCv, saveCv, getTests, addTests, deleteTest, getMockAttempts, saveMockAttempt, getStudentBundle, useLoad } from '../lib/data';
import { scanDocument } from '../lib/scan';
import { FIELD_KEYWORDS } from '../lib/scanParse';
import { FIELDS, computeRecommendations, bestField } from '../lib/recommend';
import { QUESTION_BANK, MOCK_INFO, MOCK_MINUTES, shuffled } from '../lib/mockTests';
import { Screen, Button, Field, Chip, Icon, Badge, InfoBox, Progress, ErrorState, EmptyState, Skeleton, useUI } from '../components/ui';

// ---------- shared: the "Scan with AI" card ----------
function ScanCard({ title, text, button, accept = 'image/*,application/pdf', onFile, state }) {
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
    onChange(next.slice(0, 20));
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
  const text = [cv.education, ...cv.skills, ...cv.interests, ...cv.achievements].join(' ').toLowerCase();
  return Object.fromEntries(Object.entries(FIELD_KEYWORDS).map(([f, words]) => [f, Math.min(10, words.filter((w) => text.includes(w)).length * 2)]));
};

// ---------- CV & Skills ----------
export function CvProfile() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const readOnly = profile.role !== 'student';
  const [cv, setCv] = useState(null);
  const [scan, setScan] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const { loading, error, data, reload } = useLoad(() => (studentId ? getCv(studentId) : Promise.resolve(null)), [studentId]);

  useEffect(() => {
    if (loading || error) return;
    const r = data || {};
    setCv({
      education: r.education || '', skills: r.skills || [], interests: r.interests || [],
      achievements: r.achievements || [], field_signals: r.field_signals || {}, source: r.source || 'manual',
    });
  }, [loading, error, data]);

  if (!studentId) return <Screen title="CV & Skills"><EmptyState icon="link" title="No child linked" action="Go to Home" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="CV & Skills"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !cv) return <Screen title="CV & Skills"><Skeleton cards={2} /></Screen>;

  const merge = (a, b) => [...a, ...b.filter((x) => !a.some((y) => y.toLowerCase() === x.toLowerCase()))];
  const onFile = async (file) => {
    setScan({ busy: true, text: 'Reading your CV…' }); setMsg(null);
    try {
      const r = await scanDocument('cv', file, (p, label) => setScan({ busy: true, progress: p, text: label || `Reading… ${p}%` }));
      if (!r.is_cv) { setScan({ ok: false, text: "This doesn't look like a CV, or the photo is unclear. Try a clearer photo or type your details below." }); return; }
      setCv((c) => ({
        education: c.education || r.education || '',
        skills: merge(c.skills, r.skills), interests: merge(c.interests, r.interests), achievements: merge(c.achievements, r.achievements),
        field_signals: r.field_signals, source: r.source,
      }));
      setScan({ ok: true, text: `${r.source === 'ai' ? 'AI read' : 'Read'} your CV: ${r.skills.length} skills, ${r.achievements.length} achievements. Check them below, then tap Save.` });
    } catch (e) { setScan({ ok: false, text: e.message }); }
  };

  const save = async () => {
    setMsg(null);
    const achievements = cv.achievements.map((a) => a.trim()).filter(Boolean);
    if (!cv.education.trim() && !cv.skills.length && !cv.interests.length && !achievements.length) {
      setMsg({ ok: false, text: 'Nothing to save yet. Scan your CV or add your education, at least one skill, interest or achievement first.' });
      return;
    }
    setBusy(true);
    try {
      const fromText = signalsFromText(cv);
      const field_signals = Object.fromEntries(Object.keys(FIELDS).map((f) => [f, Math.max(Number(cv.field_signals[f]) || 0, fromText[f])]));
      await saveCv(studentId, { ...cv, achievements, education: cv.education.trim() || null, field_signals });
      setCv((c) => ({ ...c, field_signals }));
      setMsg({ ok: true, text: 'Saved. Your CV now counts towards your career recommendations.' });
    } catch (e) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };

  const signals = Object.entries(cv.field_signals || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);

  return (
    <Screen title="CV & Skills">
      <p className="muted">Optional. Your skills, hobbies and achievements add a little to your career match.</p>
      {!readOnly && (
        <ScanCard title="Scan your CV" text="Upload a photo or PDF of your CV. Skills, interests and achievements are filled in for you." button="Scan CV (photo or PDF)" onFile={onFile} state={scan} />
      )}
      <Field label="Education"><input value={cv.education} onChange={(e) => setCv({ ...cv, education: e.target.value })} placeholder="e.g. FSc Pre-Engineering, Govt College Peshawar" disabled={readOnly} /></Field>
      <TagInput label="Skills" values={cv.skills} onChange={(v) => setCv({ ...cv, skills: v })} placeholder="e.g. Python, Public speaking" readOnly={readOnly} />
      <TagInput label="Interests & hobbies" values={cv.interests} onChange={(v) => setCv({ ...cv, interests: v })} placeholder="e.g. Robotics, Reading" readOnly={readOnly} />
      <Field label="Achievements (one per line)">
        <textarea value={cv.achievements.join('\n')} onChange={(e) => setCv({ ...cv, achievements: e.target.value.split('\n') })} onBlur={() => setCv({ ...cv, achievements: cv.achievements.map((a) => a.trim()).filter(Boolean) })} placeholder={'e.g. 1st position in science fair\nFirst aid certificate'} disabled={readOnly} />
      </Field>
      {signals.length > 0 && (
        <div className="card flat">
          <h3>Your CV points to</h3>
          {signals.map(([f, v]) => (
            <div className="row" key={f}><span style={{ width: 150, fontSize: 14 }}>{FIELDS[f]}</span><Progress value={v * 10} /><span className="muted small">{v}/10</span></div>
          ))}
        </div>
      )}
      {msg && <InfoBox icon={msg.ok ? 'check_circle' : 'error'} tone={msg.ok ? 'info' : 'error'}>{msg.text}</InfoBox>}
      {!readOnly && <Button onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save CV Details'}</Button>}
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
