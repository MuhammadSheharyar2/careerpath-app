// University Suggestions, University Details, Saved Universities (Figma 11, 12, 17)
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { useAuth } from '../lib/auth';
import { getUniversities, getCareers, getStudentBundle, getSavedIds, setSaved, useLoad } from '../lib/data';
import { overallPercent, eligibility, formatPKR, FIELDS, computeRecommendations, bestField, isAcademicComplete, isAssessmentComplete } from '../lib/recommend';
import { isNative } from '../lib/supabase';
import { Screen, Button, Chip, Icon, Badge, InfoBox, ErrorState, EmptyState, Skeleton, Field } from '../components/ui';

async function loadUniData(studentId, role) {
  const [unis, careers, bundle, saved] = await Promise.all([
    getUniversities(),
    getCareers(),
    studentId ? getStudentBundle(studentId) : null,
    studentId && role === 'student' ? getSavedIds(studentId) : [],
  ]);
  const programField = Object.fromEntries(careers.map((c) => [c.program, c.field]));
  // The student's best field from the career recommendations (null until academic record + assessment are done)
  const ready = bundle && isAcademicComplete(bundle.academic) && isAssessmentComplete(bundle.assessment);
  const best = ready ? bestField(computeRecommendations(bundle), bundle.assessment.answers) : null;
  return { unis, careers, programField, best, percent: overallPercent(bundle?.academic), parent: bundle?.parent, saved };
}

function Eligibility({ uni, percent }) {
  const e = eligibility(uni, percent);
  return e ? <span className={`pill pill-${e.key}`}>{e.label}</span> : null;
}

export function UniversityCard({ u, percent, onClick, programs }) {
  return (
    <button type="button" className="card card-link" onClick={onClick}>
      <div className="row">
        <Badge icon="account_balance" size={40} />
        <div className="grow">
          <div className="row between"><span className="card-title">{u.short_name}</span><Eligibility uni={u} percent={percent} /></div>
          <div className="row muted small" style={{ gap: 4 }}><Icon name="location_on" size={16} />{u.city}</div>
        </div>
      </div>
      <p style={{ fontSize: 14 }}>{formatPKR(u.fee_per_year)}/yr · Min merit {u.min_merit ?? '—'}%</p>
      <p className="muted small">Programs: {(programs || u.programs).join(', ')}</p>
      <span className="view-link">View Details <Icon name="chevron_right" size={20} /></span>
    </button>
  );
}

const FEES = [['', 'Any fee'], ['100000', 'Under 100k'], ['200000', 'Under 200k'], ['400000', 'Under 400k'], ['800000', 'Under 800k']];

// ---------- 11 University Suggestions (17 loading skeleton while it loads) ----------
export function Universities() {
  const { studentId, profile } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { loading, error, data, reload } = useLoad(() => loadUniData(studentId, profile.role), [studentId]);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [program, setProgram] = useState(params.get('program') || '');
  const [field, setFieldState] = useState(params.get('field') || '');
  const fieldChosen = useRef(Boolean(params.get('field')));
  const setField = (f) => { fieldChosen.current = true; setFieldState(f); };

  // Show only universities of the recommended field (e.g. Medical -> medical universities)
  useEffect(() => {
    if (!data || fieldChosen.current) return;
    const fromProgram = params.get('program') && data.programField[params.get('program')];
    const f = fromProgram || data.best?.field;
    if (f) setFieldState(f);
  }, [data, params]);
  const [fee, setFee] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(Boolean(params.get('program')));

  const list = useMemo(() => {
    if (!data) return [];
    const s = search.trim().toLowerCase();
    return data.unis
      .filter((u) => !s || `${u.short_name} ${u.name} ${u.city}`.toLowerCase().includes(s))
      .filter((u) => !city || u.city === city)
      .filter((u) => !program || u.programs.includes(program))
      .filter((u) => !field || u.programs.some((p) => data.programField[p] === field))
      .map((u) => ({ ...u, shown: field ? u.programs.filter((p) => data.programField[p] === field) : u.programs }))
      .filter((u) => !fee || (u.fee_per_year ?? 0) <= Number(fee))
      .filter((u) => !eligibleOnly || eligibility(u, data.percent)?.key === 'ok')
      .sort((x, y) => (data.parent?.preferred_city === y.city) - (data.parent?.preferred_city === x.city));
  }, [data, search, city, program, fee, eligibleOnly, field]);

  let body;
  if (error) body = <ErrorState title="Couldn't load universities" text="Check your internet connection and try again." onRetry={reload} />;
  else if (loading) body = <Skeleton cards={3} message="Finding universities that match your record…" />;
  else {
    const cities = [...new Set(data.unis.map((u) => u.city))].sort();
    const programs = [...new Set(data.careers.filter((c) => !field || c.field === field).map((c) => c.program))];
    body = (
      <>
        <div className="row">
          <div className="field-box grow" style={{ borderRadius: 24, background: '#E3F0FF', border: 0 }}>
            <Icon name="search" color="#5F6B7A" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search university..." aria-label="Search university" />
          </div>
          <button className="badge badge-light" style={{ width: 48, height: 48, borderRadius: 12, border: 0, cursor: 'pointer' }} aria-label="Filters" onClick={() => setShowFilters(!showFilters)}>
            <Icon name="filter_list" />
          </button>
        </div>
        {showFilters && (
          <div className="card flat stack-sm">
            <div className="two-col">
              <Field label="City"><select value={city} onChange={(e) => setCity(e.target.value)}><option value="">All cities</option>{cities.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Fee per year"><select value={fee} onChange={(e) => setFee(e.target.value)}>{FEES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            </div>
            <Field label="Degree program"><select value={program} onChange={(e) => setProgram(e.target.value)}><option value="">All programs</option>{programs.map((p) => <option key={p}>{p}</option>)}</select></Field>
          </div>
        )}
        <div className="row-wrap">
          <Chip selected={!field} onClick={() => setField('')}>All fields</Chip>
          {Object.entries(FIELDS).map(([k, l]) => <Chip key={k} selected={field === k} onClick={() => setField(field === k ? '' : k)}>{l}</Chip>)}
        </div>
        {data.best && field === data.best.field && (
          <InfoBox icon="check_circle">Showing <b>{FIELDS[field]}</b> universities because it is your best field (top career: {data.best.career.name}). Tap "All fields" to see every university.</InfoBox>
        )}
        <p className="muted small">{list.length} of {data.unis.length} universities</p>
        <div className="row-wrap">
          {city && <Chip selected onClick={() => setCity('')}>{city} ✕</Chip>}
          {program && <Chip selected onClick={() => setProgram('')}>{program} ✕</Chip>}
          {fee && <Chip selected onClick={() => setFee('')}>{FEES.find((f) => f[0] === fee)[1]} ✕</Chip>}
          {data.percent !== null && <Chip selected={eligibleOnly} onClick={() => setEligibleOnly(!eligibleOnly)}>Eligible for me ({data.percent}%)</Chip>}
        </div>
        {list.length === 0 ? (
          <EmptyState icon="search" title="No universities match" text="Try removing some filters." action="Clear filters" onAction={() => { setCity(''); setProgram(''); setFee(''); setEligibleOnly(false); setSearch(''); setField(''); }} />
        ) : (
          list.map((u) => <UniversityCard key={u.id} u={u} programs={u.shown} percent={data.percent} onClick={() => navigate(`/universities/${u.id}`)} />)
        )}
        <p className="muted small center-text">Fee and merit values are sample data. Always check the university website.</p>
      </>
    );
  }
  return <Screen title="Universities" nav>{body}</Screen>;
}

const openLink = async (url) => {
  if (!url) return;
  if (isNative) await Browser.open({ url });
  else window.open(url, '_blank', 'noopener');
};

// ---------- 12 University Details ----------
export function UniversityDetails() {
  const { id } = useParams();
  const { studentId, profile } = useAuth();
  const { loading, error, data, reload } = useLoad(() => loadUniData(studentId, profile.role), [studentId]);
  const [saved, setSavedState] = useState(null);
  const [msg, setMsg] = useState('');

  if (error) return <Screen title="University Details"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="University Details"><Skeleton cards={2} /></Screen>;
  const u = data.unis.find((x) => x.id === id);
  if (!u) return <Screen title="University Details"><EmptyState title="University not found" /></Screen>;

  const isSaved = saved ?? data.saved.includes(u.id);
  const canSave = profile.role === 'student';
  const toggle = async () => {
    try {
      await setSaved(studentId, u.id, !isSaved);
      setSavedState(!isSaved);
      setMsg(!isSaved ? 'Saved to your list.' : 'Removed from your list.');
    } catch (e) { setMsg(e.message); }
  };
  const e = eligibility(u, data.percent);

  return (
    <Screen title="University Details">
      <div className="card tint row">
        <Badge icon="account_balance" size={56} tone="white" />
        <div className="grow">
          <div className="card-title">{u.short_name}</div>
          <div className="small">{u.name}</div>
          <div className="row muted small" style={{ gap: 4 }}><Icon name="location_on" size={16} />{u.city}</div>
        </div>
      </div>
      <div className="two-col">
        <div className="card flat"><span className="muted small">Fee (approx.)</span><b>{formatPKR(u.fee_per_year)} / yr</b></div>
        <div className="card flat"><span className="muted small">Minimum merit</span><b>{u.min_merit ?? '—'}%</b></div>
      </div>
      {e && (
        <InfoBox icon={e.key === 'ok' ? 'check_circle' : 'error'} tone={e.key === 'low' ? 'error' : 'info'}>
          Your marks: <b>{data.percent}%</b> — {e.label.toLowerCase()} ({u.min_merit}% needed).
        </InfoBox>
      )}
      <div className="stack-sm"><h3>Admission requirements</h3><ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>{u.requirements.map((r) => <li key={r}>{r}</li>)}</ul></div>
      <div className="stack-sm"><h3>Degree programs</h3><div className="row-wrap">{u.programs.map((p) => <Chip key={p}>{p}</Chip>)}</div></div>
      <div className="stack-sm"><h3>Hostel</h3><p className="muted">{u.hostel ? 'Available for students from other cities.' : 'Not available — students arrange their own housing.'}</p></div>
      {msg && <InfoBox>{msg}</InfoBox>}
      <div className="spacer" />
      <div className={canSave ? 'two-col' : ''}>
        {canSave && <Button onClick={toggle}><Icon name={isSaved ? 'bookmark' : 'bookmark_border'} size={20} />{isSaved ? 'Saved' : 'Save'}</Button>}
        <Button variant="secondary" onClick={() => openLink(u.website)} disabled={!u.website}><Icon name="open_in_new" size={18} />Visit Website</Button>
      </div>
    </Screen>
  );
}

// ---------- Saved universities (student) ----------
export function Saved() {
  const { studentId, profile } = useAuth();
  const navigate = useNavigate();
  const { loading, error, data, reload } = useLoad(() => loadUniData(studentId, profile.role), [studentId]);
  let body;
  if (error) body = <ErrorState text={error} onRetry={reload} />;
  else if (loading) body = <Skeleton cards={2} />;
  else {
    const list = data.unis.filter((u) => data.saved.includes(u.id));
    body = list.length
      ? list.map((u) => <UniversityCard key={u.id} u={u} percent={data.percent} onClick={() => navigate(`/universities/${u.id}`)} />)
      : <EmptyState icon="bookmark_border" title="No saved universities yet" text="Universities you save will appear here so you can compare them later." action="Browse Universities" onAction={() => navigate('/universities')} />;
  }
  return <Screen title="Saved Universities" nav>{body}</Screen>;
}
