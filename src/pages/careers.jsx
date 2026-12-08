// Career Recommendations, Career Details, Career Comparison (Figma 08–10, 15)
import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getStudentBundle, saveAssessment, useLoad } from '../lib/data';
import { computeRecommendations, bestField, admissionText, isAcademicComplete, isAssessmentComplete, isParentComplete, FIELDS } from '../lib/recommend';
import { Screen, Button, Chip, Icon, Badge, InfoBox, ErrorState, EmptyState, Skeleton, Field } from '../components/ui';

// Loads everything needed and works out the recommendations
function useRecommendations() {
  const { studentId } = useAuth();
  const res = useLoad(() => (studentId ? getStudentBundle(studentId) : Promise.resolve(null)), [studentId]);
  const recs = useMemo(() => (res.data ? computeRecommendations(res.data) : []), [res.data]);
  const ready = res.data && isAcademicComplete(res.data.academic) && isAssessmentComplete(res.data.assessment);
  return { ...res, recs, ready, studentId };
}

// Figma 15 – Empty state + "link child" state
function NotReady({ data, studentId }) {
  const navigate = useNavigate();
  if (!studentId) return <EmptyState icon="link" title="No child linked" text="Link your child's account from Home to see their recommendations." action="Go to Home" onAction={() => navigate('/home')} />;
  const missing = !isAcademicComplete(data?.academic) ? '/academic' : '/assessment';
  return (
    <EmptyState icon="assignment" title="No recommendations yet"
      text="Complete all sections (academic record, assessment and parent questionnaire) to get your personalised results."
      action="Complete My Sections" onAction={() => navigate(missing)} />
  );
}

// Green / amber / red line saying whether the student can get admission
export function AdmissionLine({ c }) {
  const text = admissionText(c);
  if (!text) return null;
  const ok = c.streamOk && c.admission?.status === 'yes';
  const close = c.streamOk && c.admission?.status === 'close';
  return (
    <p className="small" style={{ fontWeight: 600, color: ok ? '#2E7D32' : close ? '#B45309' : '#D32F2F' }}>
      {ok ? '✓ ' : close ? '≈ ' : '✗ '}{text}
    </p>
  );
}

export function CareerCard({ c, onClick, shown }) {
  return (
    <button type="button" className="card card-link" onClick={onClick}>
      <div className="row">
        <Badge icon="work" size={44} />
        <div className="grow"><div className="card-title">{c.name}</div><div className="match">{shown ?? c.match}% match · {c.level}</div></div>
      </div>
      <AdmissionLine c={c} />
      <p className="muted">Why: {c.reasons.filter((r) => r !== admissionText(c)).slice(0, 2).join(' ')}</p>
      <span className="view-link">View Details <Icon name="chevron_right" size={20} /></span>
    </button>
  );
}

// Show one decimal only when two neighbouring careers would otherwise look tied (e.g. 76% and 76%)
const shownMatch = (list, i) => {
  const r = (x) => Math.round(x.exact);
  const tied = (list[i - 1] && r(list[i - 1]) === r(list[i])) || (list[i + 1] && r(list[i + 1]) === r(list[i]));
  return tied ? (Math.round(list[i].exact * 10) / 10).toFixed(1) : list[i].match;
};

// One clear best field; when two fields are almost equal the student picks between them
function BestFieldCard({ best, canChoose, onChoose }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!best) return null;
  if (best.needsTiebreak) {
    const choose = async (field) => {
      setBusy(true); setErr('');
      try { await onChoose(field); } catch (e) { setErr(e.message); } finally { setBusy(false); }
    };
    return (
      <div className="card tint">
        <span className="label-caps">One more question</span>
        <h2>{best.label} and {best.runnerUp.label} are very close</h2>
        <p className="muted">Your marks and answers fit both almost equally ({best.career.match}% and {best.runnerUp.career.match}%). {canChoose ? 'Which one interests you more? We will make it your best field.' : 'Ask your child to choose the one they prefer.'}</p>
        {canChoose && <div className="two-col">{[best, best.runnerUp].map((f) => <Button key={f.field} variant="secondary" disabled={busy} onClick={() => choose(f.field)}>{f.label}</Button>)}</div>}
        {err && <p className="field-error">{err}</p>}
      </div>
    );
  }
  return (
    <div className="card tint" style={{ border: '2px solid #1565C0' }}>
      <span className="label-caps">Your best field</span>
      <div className="row">
        <Badge icon="check_circle" size={48} tone="white" />
        <div className="grow"><h2>{best.label}</h2><div className="match">Recommended career: {best.career.name} · {best.career.match}% match</div></div>
      </div>
      <AdmissionLine c={best.career} />
      {best.skipped && (
        <p className="small">{best.skipped.name} is your top interest in this field, but {(admissionText(best.skipped) || '').replace(/^./, (ch) => ch.toLowerCase()).replace(/\.$/, '')}. {best.career.name} is recommended because you can get admission there.</p>
      )}
      {best.runnerUp && (
        <p className="muted small">Ahead of {best.runnerUp.label} ({best.runnerUp.career.match}%){best.reasons.length ? ` because ${best.reasons.join(', ')}.` : '.'}</p>
      )}
    </div>
  );
}

// ---------- 08 Career Recommendations ----------
export function Recommendations() {
  const navigate = useNavigate();
  const { loading, error, data, reload, recs, ready, studentId } = useRecommendations();
  const { profile } = useAuth();
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? recs : recs.slice(0, 3);

  let body;
  if (error) body = <ErrorState title="Couldn't load recommendations" text="Check your internet connection and try again. Your answers are saved." onRetry={reload} secondary="Go to Home" onSecondary={() => navigate('/home')} />;
  else if (loading) body = <Skeleton cards={3} message="Working out your best career matches…" />;
  else if (!ready) body = <NotReady data={data} studentId={studentId} />;
  else body = (
    <>
      <div className="row">
        <p className="muted grow">Based on marks, assessment answers and parent input.</p>
        <Button variant="secondary" className="btn-small" onClick={() => navigate('/compare')}><Icon name="compare_arrows" size={16} /> Compare</Button>
      </div>
      {!isParentComplete(data.parent) && (
        <InfoBox icon="people">The parent questionnaire is not filled yet. <button className="link-btn" onClick={() => navigate('/parent-questionnaire')}>Fill it now</button> for better results.</InfoBox>
      )}
      <BestFieldCard best={bestField(recs, data.assessment?.answers)} canChoose={profile.role === 'student'} onChoose={async (field) => { await saveAssessment(studentId, { ...data.assessment.answers, tiebreak: field }, true); reload(); }} />
      <h3>Top careers for you</h3>
      {list.map((c, i) => <CareerCard key={c.slug} c={c} onClick={() => navigate(`/careers/${c.slug}`)} />)}
      {recs.length > 3 && <Button variant="secondary" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show top 3 only' : `Show all ${recs.length} careers`}</Button>}
      <p className="muted small center-text">These are suggestions to guide you; the final choice is yours.</p>
    </>
  );
  return <Screen title="Career Recommendations" nav>{body}</Screen>;
}

function Section({ title, children }) {
  return <div className="stack-sm"><h3>{title}</h3>{children}</div>;
}

// ---------- 09 Career Details ----------
export function CareerDetails() {
  const { slug } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { loading, error, reload, recs, ready, data, studentId } = useRecommendations();
  const c = recs.find((r) => r.slug === slug);

  if (error) return <Screen title="Career Details"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="Career Details"><Skeleton cards={2} /></Screen>;
  if (!c) return <Screen title="Career Details"><EmptyState title="Career not found" action="Back to Careers" onAction={() => navigate('/careers')} /></Screen>;

  return (
    <Screen title="Career Details">
      <div className="card tint row">
        <Badge icon="work" size={48} tone="white" />
        <div className="grow"><div className="card-title">{c.name}</div>{ready && <div className="match">{c.match}% match · {c.level}</div>}<div className="muted small">{FIELDS[c.field]}</div></div>
      </div>
      <p className="muted">{c.description}</p>
      {ready ? (
        <Section title="Why recommended"><ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>{c.reasons.map((r) => <li key={r}>{r}</li>)}</ul></Section>
      ) : (
        <NotReady data={data} studentId={studentId} />
      )}
      <Section title="Required skills"><div className="row-wrap">{c.skills.map((s) => <Chip key={s}>{s}</Chip>)}</div></Section>
      <Section title="Education path"><p className="muted">{c.education_path}</p></Section>
      <Section title="Career opportunities"><p className="muted">{c.opportunities.join(', ')}</p></Section>
      <div className="two-col">
        <Section title="Advantages"><p className="muted">{c.advantages}</p></Section>
        <Section title="Challenges"><p className="muted">{c.challenges}</p></Section>
      </div>
      <Section title="Future scope"><p className="muted">{c.future_scope}</p></Section>
      <Button onClick={() => navigate(`/universities?program=${encodeURIComponent(c.program)}`)}>Find Universities</Button>
      <Button variant="secondary" onClick={() => navigate(`/compare?a=${c.slug}`)}>Compare with another career</Button>
      {profile.role === 'student' && <Button variant="secondary" onClick={() => navigate(`/mock/${c.field}`)}>Take a free mock test</Button>}
    </Screen>
  );
}

// ---------- 10 Career Comparison ----------
export function Compare() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { loading, error, reload, recs, ready } = useRecommendations();
  const [a, setA] = useState(params.get('a'));
  const [b, setB] = useState(params.get('b'));

  if (error) return <Screen title="Compare Careers"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="Compare Careers"><Skeleton cards={2} /></Screen>;

  const A = recs.find((r) => r.slug === a) || recs[0];
  const B = recs.find((r) => r.slug === b && r.slug !== A?.slug) || recs.find((r) => r.slug !== A?.slug);
  if (!A || !B) return <Screen title="Compare Careers"><EmptyState title="Nothing to compare yet" /></Screen>;

  const rows = [
    ['Match', ready ? `${A.match}%` : '—', ready ? `${B.match}%` : '—'],
    ['Admission', ready ? (admissionText(A) || '—') : '—', ready ? (admissionText(B) || '—') : '—'],
    ['Field', FIELDS[A.field], FIELDS[B.field]],
    ['Key subjects', A.key_subjects.join(', '), B.key_subjects.join(', ')],
    ['Skills', A.skills.slice(0, 3).join(', '), B.skills.slice(0, 3).join(', ')],
    ['Degree', A.program, B.program],
    ['Job options', A.opportunities.slice(0, 2).join(', '), B.opportunities.slice(0, 2).join(', ')],
    ['Future scope', A.future_scope, B.future_scope],
    ['Advantages', A.advantages, B.advantages],
    ['Challenges', A.challenges, B.challenges],
  ];
  const picker = (value, onChange, other) => (
    <Field>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {recs.filter((r) => r.slug !== other).map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
      </select>
    </Field>
  );

  return (
    <Screen title="Compare Careers">
      <p className="muted">Pick two careers to compare side by side.</p>
      <div className="two-col">{picker(A.slug, setA, B.slug)}{picker(B.slug, setB, A.slug)}</div>
      <div className="card flat" style={{ padding: '8px 16px' }}>
        <table className="table compare">
          <thead><tr><th /><th style={{ color: '#1565C0' }}>{A.name}</th><th style={{ color: '#1565C0' }}>{B.name}</th></tr></thead>
          <tbody>{rows.map(([k, x, y]) => <tr key={k}><td>{k}</td><td>{x}</td><td>{y}</td></tr>)}</tbody>
        </table>
      </div>
      <InfoBox icon="people">Discuss both options with your parents and teachers before deciding.</InfoBox>
      <Button onClick={() => navigate(`/universities?program=${encodeURIComponent(A.program)}`)}>View Universities for {A.name}</Button>
    </Screen>
  );
}
