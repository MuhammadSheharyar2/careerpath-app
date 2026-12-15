// University recommendations + search, university details, saved universities
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { useAuth } from '../lib/auth';
import { getUniversities, getCareers, getStudentBundle, getSavedIds, setSaved, useLoad } from '../lib/data';
import {
  overallPercent, eligibility, formatPKR, FIELDS, computeRecommendations, bestField, isAcademicComplete, isAssessmentComplete, scoreUniversity, yearlyBudget,
} from '../lib/recommend';
import { matchesUniversity, searchRank } from '../lib/search';
import { isNative } from '../lib/supabase';
import { Screen, Button, Chip, Icon, Badge, InfoBox, ErrorState, EmptyState, Skeleton, Field, Tabs, ProgressRing, useUI } from '../components/ui';
import { UniMonogram, CampusPhoto } from '../components/art';

async function loadUniData(studentId, role) {
  const [unis, careers, bundle, saved] = await Promise.all([
    getUniversities(),
    getCareers(),
    studentId ? getStudentBundle(studentId) : null,
    studentId && role === 'student' ? getSavedIds(studentId) : [],
  ]);
  const programField = Object.fromEntries(careers.map((c) => [c.program, c.field]));
  const ready = bundle && isAcademicComplete(bundle.academic) && isAssessmentComplete(bundle.assessment);
  const recs = ready ? computeRecommendations(bundle) : [];
  const best = ready ? bestField(recs, bundle.assessment.answers) : null;
  return { unis, careers, programField, best, recs, percent: overallPercent(bundle?.academic), parent: bundle?.parent, saved };
}

export function SampleBadge({ u }) {
  return u.data_status === 'verified'
    ? <span className="pill pill-ok" title={u.last_verified ? `Checked ${u.last_verified}` : ''}><Icon name="shield" size={12} />Verified</span>
    : <span className="pill pill-sample" title="Fee and merit are indicative sample values. Check the official website."><Icon name="info" size={12} />Sample data</span>;
}

function EligPill({ e }) {
  return e ? <span className={`pill pill-${e.key}`}>{e.label}</span> : <span className="pill pill-neutral">Add marks to check</span>;
}

export function UniversityCard({ u, percent, onClick, programs, score }) {
  const e = eligibility(u, percent);
  return (
    <button type="button" className="card card-link uni-card" onClick={onClick}>
      <CampusPhoto u={u} height={140} className="uni-card-photo" />
      <div className="row row-top">
        <UniMonogram name={u.name} short={u.short_name} size={48} />
        <div className="grow stack-sm" style={{ gap: 2 }}>
          <span className="card-title">{u.short_name}</span>
          <span className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</span>
        </div>
        <div className="stack-sm" style={{ alignItems: 'flex-end', gap: 4 }}>
          <EligPill e={e} />
          {score && <span className="fit-score" title="Fit score out of 100 (see How scoring works)"><b>{score.score}</b>/100 fit</span>}
        </div>
      </div>
      <div className="row-wrap small muted" style={{ gap: 12 }}>
        <span className="row" style={{ gap: 4 }}><Icon name="location_on" size={14} />{u.city}</span>
        {u.sector && <span style={{ textTransform: 'capitalize' }}>{u.sector}</span>}
        <span className="row" style={{ gap: 4 }}><Icon name="wallet" size={14} />{formatPKR(u.fee_per_year)}/yr</span>
        <span>Merit {u.min_merit ?? '—'}%</span>
      </div>
      <p className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(programs || u.programs).join(' · ')}</p>
      {score?.reasons?.length > 0 && <ul className="small muted">{score.reasons.slice(0, 3).map((r) => <li key={r}>{r}</li>)}</ul>}
      <div className="row between"><SampleBadge u={u} /><span className="view-link">Details <Icon name="chevron_right" size={16} /></span></div>
    </button>
  );
}

const FEES = [['', 'Any fee'], ['100000', 'Up to PKR 100k'], ['200000', 'Up to PKR 200k'], ['400000', 'Up to PKR 400k'], ['800000', 'Up to PKR 800k']];
const PAGE = 12;

export function Universities() {
  const { studentId, profile } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { loading, error, data, reload } = useLoad(() => loadUniData(studentId, profile.role), [studentId]);
  const [tab, setTab] = useState(params.get('program') || params.get('q') ? 'search' : 'recommended');
  const [search, setSearch] = useState(params.get('q') || '');
  const [city, setCity] = useState('');
  const [sector, setSector] = useState('');
  const [program, setProgram] = useState(params.get('program') || '');
  const [field, setField] = useState(params.get('field') || '');
  const [fee, setFee] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [hostelOnly, setHostelOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => { setLimit(PAGE); }, [search, city, sector, program, field, fee, eligibleOnly, hostelOnly, tab]);

  const recommended = useMemo(() => {
    if (!data?.best) return [];
    const top = data.best.career;
    const others = data.recs.filter((r) => r.slug !== top.slug && r.streamOk).slice(0, 3).map((r) => r.program);
    return data.unis
      .map((u) => ({ u, score: scoreUniversity(u, { topProgram: top.program, otherPrograms: others, percent: data.percent, parent: data.parent }) }))
      .filter((x) => x.score.parts.program > 0)
      .sort((a, b) => b.score.score - a.score.score);
  }, [data]);

  const results = useMemo(() => {
    if (!data) return [];
    return data.unis
      .filter((u) => matchesUniversity(u, search))
      .filter((u) => !city || u.city === city)
      .filter((u) => !sector || u.sector === sector)
      .filter((u) => !program || u.programs.includes(program))
      .filter((u) => !field || u.programs.some((p) => data.programField[p] === field))
      .filter((u) => !fee || (u.fee_per_year ?? Infinity) <= Number(fee))
      .filter((u) => !eligibleOnly || eligibility(u, data.percent)?.key === 'ok')
      .filter((u) => !hostelOnly || u.hostel)
      .map((u) => ({ ...u, shown: field ? u.programs.filter((p) => data.programField[p] === field) : u.programs }))
      .sort((a, b) => searchRank(b, search) - searchRank(a, search) || a.short_name.localeCompare(b.short_name));
  }, [data, search, city, sector, program, field, fee, eligibleOnly, hostelOnly]);

  const clear = () => { setSearch(''); setCity(''); setSector(''); setProgram(''); setField(''); setFee(''); setEligibleOnly(false); setHostelOnly(false); };
  const filtersOn = [city, sector, program, field, fee, eligibleOnly, hostelOnly].filter(Boolean).length;

  let body;
  if (error) body = <ErrorState title="Couldn't load universities" text="Check your internet connection and try again." onRetry={reload} />;
  else if (loading) body = <Skeleton cards={3} message="Finding universities that match your record…" />;
  else if (tab === 'recommended') {
    body = !data.best ? (
      <EmptyState icon="account_balance" title="Recommendations need your results"
        text="Complete the academic record and career assessment. Meanwhile you can search all universities."
        action="Search all universities" onAction={() => setTab('search')} />
    ) : (
      <>
        <InfoBox>
          Ranked for <b>{data.best.career.name}</b> ({data.best.career.program}) using program fit (35), merit eligibility (30), budget (20), city (10) and hostel (5).
          {yearlyBudget(data.parent) ? ` Family budget: ${formatPKR(yearlyBudget(data.parent))}/yr.` : ' No budget given yet.'} <Link to="/methodology">Details</Link>
        </InfoBox>
        {recommended.length === 0 ? <EmptyState icon="search" title="No universities offer this program in our list" /> : (
          <div className="grid-2">
            {recommended.slice(0, limit).map(({ u, score }) => <UniversityCard key={u.id} u={u} score={score} percent={data.percent} onClick={() => navigate(`/universities/${u.id}`)} />)}
          </div>
        )}
        {recommended.length > limit && <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</Button>}
      </>
    );
  } else {
    const cities = [...new Set(data.unis.map((u) => u.city))].sort();
    const programs = [...new Set(data.careers.filter((c) => !field || c.field === field).map((c) => c.program))];
    body = (
      <>
        <div className="card flat">
          <Field leading={<Icon name="search" size={18} />} trailing={search && <button className="icon-btn" aria-label="Clear search" onClick={() => setSearch('')}><Icon name="close" size={16} /></button>}>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, abbreviation or city (e.g. FAST, NUST, Lahore)" aria-label="Search universities" />
          </Field>
          <div className="grid-4" style={{ gap: 10 }}>
            <Field label="City"><select value={city} onChange={(e) => setCity(e.target.value)}><option value="">All cities</option>{cities.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Type"><select value={sector} onChange={(e) => setSector(e.target.value)}><option value="">Public & private</option><option value="public">Public</option><option value="private">Private</option></select></Field>
            <Field label="Degree"><select value={program} onChange={(e) => setProgram(e.target.value)}><option value="">All degrees</option>{programs.map((p) => <option key={p}>{p}</option>)}</select></Field>
            <Field label="Yearly fee"><select value={fee} onChange={(e) => setFee(e.target.value)}>{FEES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          </div>
          <div className="row-wrap">
            <Chip selected={!field} onClick={() => setField('')}>All fields</Chip>
            {Object.entries(FIELDS).map(([k, l]) => <Chip key={k} selected={field === k} onClick={() => setField(field === k ? '' : k)}>{l}</Chip>)}
            {data.percent !== null && <Chip selected={eligibleOnly} onClick={() => setEligibleOnly(!eligibleOnly)}>Meets my merit ({data.percent}%)</Chip>}
            <Chip selected={hostelOnly} onClick={() => setHostelOnly(!hostelOnly)}>Hostel</Chip>
          </div>
        </div>
        <div className="row between"><span className="small muted">{results.length} of {data.unis.length} universities</span>{(filtersOn > 0 || search) && <button className="link-btn small" onClick={clear}>Clear all</button>}</div>
        {results.length === 0 ? (
          <EmptyState icon="search" title="No universities match" text="Try a different spelling or remove some filters." action="Clear filters" onAction={clear} />
        ) : (
          <div className="grid-2">
            {results.slice(0, limit).map((u) => <UniversityCard key={u.id} u={u} programs={u.shown} percent={data.percent} onClick={() => navigate(`/universities/${u.id}`)} />)}
          </div>
        )}
        {results.length > limit && <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>Show more ({results.length - limit} left)</Button>}
      </>
    );
  }
  return (
    <Screen title="Universities" subtitle="Recommendations based on your career, merit, budget and city — or search the full list.">
      <Tabs value={tab} onChange={setTab} items={[['recommended', 'Recommended for you'], ['search', 'Search all']]} />
      {body}
      <p className="small muted center-text">Fee and merit values marked “Sample data” are indicative, not official. Always confirm on the university’s website.</p>
    </Screen>
  );
}

const openLink = async (url) => {
  if (!url) return;
  if (isNative) await Browser.open({ url });
  else window.open(url, '_blank', 'noopener');
};

export function UniversityDetails() {
  const { id } = useParams();
  const { studentId, profile } = useAuth();
  const { toast } = useUI();
  const navigate = useNavigate();
  const { loading, error, data, reload } = useLoad(() => loadUniData(studentId, profile.role), [studentId]);
  const [saved, setSavedState] = useState(null);
  const [busy, setBusy] = useState(false);

  if (error) return <Screen title="University"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="University"><Skeleton cards={2} /></Screen>;
  const u = data.unis.find((x) => x.id === id);
  if (!u) return <Screen title="University"><EmptyState title="University not found" action="Back to universities" onAction={() => navigate('/universities')} /></Screen>;

  const isSaved = saved ?? data.saved.includes(u.id);
  const canSave = profile.role === 'student';
  const toggle = async () => {
    setBusy(true);
    try {
      await setSaved(studentId, u.id, !isSaved);
      setSavedState(!isSaved);
      toast(!isSaved ? `${u.short_name} saved to your list.` : `${u.short_name} removed.`);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const e = eligibility(u, data.percent);
  const top = data.best?.career;
  const score = top ? scoreUniversity(u, { topProgram: top.program, percent: data.percent, parent: data.parent }) : null;

  return (
    <Screen title={u.short_name} subtitle={u.name}
      actions={<>
        {canSave && <Button variant={isSaved ? 'secondary' : 'primary'} onClick={toggle} loading={busy}><Icon name={isSaved ? 'bookmark' : 'bookmark_border'} size={16} />{isSaved ? 'Saved' : 'Save'}</Button>}
        <Button variant="secondary" onClick={() => openLink(u.website)} disabled={!u.website}><Icon name="open_in_new" size={16} />Official website</Button>
      </>}>
      <CampusPhoto u={u} height={240} className="uni-hero-photo" credit={false} />
      {u.image_url && u.image_credit && (
        <p className="small muted" style={{ marginTop: -4 }}>Photo: {u.image_credit}{u.image_source && <> · <a href={u.image_source} target="_blank" rel="noopener noreferrer">source &amp; licence</a></>}</p>
      )}
      <div className="row-wrap"><SampleBadge u={u} />{u.sector && <span className="pill pill-info">{u.sector}</span>}<span className="pill pill-neutral"><Icon name="location_on" size={12} />{u.city}</span></div>
      <div className="grid-4">
        <div className="card flat stat"><span className="stat-label">Fee per year</span><span className="stat-value" style={{ fontSize: 20 }}>{formatPKR(u.fee_per_year)}</span></div>
        <div className="card flat stat"><span className="stat-label">Listed minimum merit</span><span className="stat-value" style={{ fontSize: 20 }}>{u.min_merit ?? '—'}%</span></div>
        <div className="card flat stat"><span className="stat-label">Your aggregate</span><span className="stat-value" style={{ fontSize: 20 }}>{data.percent ?? '—'}{data.percent !== null && '%'}</span></div>
        <div className="card flat stat"><span className="stat-label">Hostel</span><span className="stat-value" style={{ fontSize: 20 }}>{u.hostel ? 'Available' : 'No'}</span></div>
      </div>
      {e && <InfoBox tone={e.key === 'ok' ? 'success' : e.key === 'close' ? 'warn' : 'error'}>Eligibility estimate: <b>{e.label}</b> — your {data.percent}% vs listed merit {u.min_merit}%. This is not an admission decision.</InfoBox>}
      {u.data_status !== 'verified' && <InfoBox tone="warn">Fee and merit for {u.short_name} are <b>sample values</b> for demonstration. Check the official website for current figures.</InfoBox>}
      <div className="grid-2">
        <div className="card"><h3>Admission requirements</h3><ul className="muted">{(u.requirements || []).map((r) => <li key={r}>{r}</li>)}</ul></div>
        <div className="card"><h3>Degree programs</h3><div className="row-wrap">{u.programs.map((p) => <Chip key={p} static>{p}</Chip>)}</div></div>
      </div>
      {score && (
        <div className="card">
          <div className="row"><ProgressRing value={score.score} size={56} stroke={6} /><div className="stack-sm"><h3>Fit for {top.name}</h3><p className="small muted">Program {score.parts.program}/35 · Merit {score.parts.elig}/30 · Budget {score.parts.afford}/20 · City {score.parts.loc}/10 · Hostel {score.parts.hostel}/5</p></div></div>
          <ul className="muted small">{score.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}
    </Screen>
  );
}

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
      ? <div className="grid-2">{list.map((u) => <UniversityCard key={u.id} u={u} percent={data.percent} onClick={() => navigate(`/universities/${u.id}`)} />)}</div>
      : <EmptyState icon="bookmark_border" title="No saved universities yet" text="Save universities to build your shortlist and compare them later." action="Browse universities" onAction={() => navigate('/universities')} />;
  }
  return <Screen title="Saved universities" subtitle="Your shortlist.">{body}</Screen>;
}
