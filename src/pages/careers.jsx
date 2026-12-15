// Career recommendations, career details, career comparison
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getStudentBundle, saveAssessment, saveRecSnapshot, useLoad } from '../lib/data';
import { computeRecommendations, bestField, admissionText, isAcademicComplete, isAssessmentComplete, isParentComplete, overallPercent, FIELDS } from '../lib/recommend';
import { Screen, Button, Chip, Icon, Badge, InfoBox, ErrorState, EmptyState, Skeleton, Field, Progress, ProgressRing } from '../components/ui';
import { FieldCover } from '../components/art';

// Loads everything needed and works out the recommendations
function useRecommendations() {
  const { studentId, profile } = useAuth();
  const res = useLoad(() => (studentId ? getStudentBundle(studentId) : Promise.resolve(null)), [studentId]);
  const recs = useMemo(() => (res.data ? computeRecommendations(res.data) : []), [res.data]);
  const ready = Boolean(res.data && isAcademicComplete(res.data.academic) && isAssessmentComplete(res.data.assessment));
  // Keep the latest result for dashboards / admin statistics (student only, best effort)
  useEffect(() => {
    if (ready && profile.role === 'student' && recs.length) saveRecSnapshot(studentId, recs, bestField(recs, res.data.assessment?.answers)?.field);
  }, [ready, recs]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...res, recs, ready, studentId };
}

function NotReady({ data, studentId }) {
  const navigate = useNavigate();
  if (!studentId) return <EmptyState icon="link" title="No child linked" text="Link your child's account from the dashboard to see their recommendations." action="Go to dashboard" onAction={() => navigate('/home')} />;
  const missing = !isAcademicComplete(data?.academic) ? '/academic' : '/assessment';
  return (
    <EmptyState icon="assignment" title="No recommendations yet"
      text="Complete your academic record and the career assessment to get personalised, explained recommendations."
      action={missing === '/academic' ? 'Add academic record' : 'Take the assessment'} onAction={() => navigate(missing)} />
  );
}

const levelTone = (c) => (!c.streamOk ? 'pill-low' : c.match >= 75 ? 'pill-ok' : c.match >= 55 ? 'pill-info' : 'pill-neutral');

// Admission chance is shown separately from suitability: it is NOT confirmed eligibility
export function AdmissionLine({ c }) {
  const text = admissionText(c);
  if (!text) return null;
  const ok = c.streamOk && c.admission?.status === 'yes';
  const close = c.streamOk && c.admission?.status === 'close';
  return <InfoBox tone={ok ? 'success' : close ? 'warn' : 'error'}>{text}</InfoBox>;
}

export function FactorBars({ c }) {
  return (
    <div className="stack-sm" style={{ gap: 8 }}>
      {c.factors.map((f) => (
        <div className="factor" key={f.key} title={`${f.weight}% weight × ${Math.round(f.score)} = ${(f.weight * f.score / 100).toFixed(1)} points`}>
          <span className="factor-name">{f.label} <span className="subtle">· {f.weight}%</span></span>
          <Progress value={f.score} thin tone={f.score >= 70 ? 'green' : f.score >= 40 ? undefined : 'amber'} />
          <span className="factor-val">{Math.round(f.score)}</span>
        </div>
      ))}
    </div>
  );
}

export function CareerCard({ c, onClick, rank }) {
  return (
    <button type="button" className="card card-link career-card" onClick={onClick}>
      <FieldCover field={c.field} title={FIELDS[c.field]} height={78} />
      <div className="row row-top">
        <ProgressRing value={c.match} size={58} stroke={6} color={c.streamOk ? 'var(--primary)' : 'var(--red)'} />
        <div className="grow stack-sm" style={{ gap: 4 }}>
          <div className="row between" style={{ alignItems: 'flex-start' }}>
            <span className="card-title">{rank ? `${rank}. ` : ''}{c.name}</span>
            <span className={`pill ${levelTone(c)}`}>{c.level}</span>
          </div>
          <span className="small muted">{FIELDS[c.field]} · {c.program}</span>
        </div>
      </div>
      <p className="muted small">{c.reasons.filter((r) => r !== admissionText(c)).slice(0, 2).join(' ')}</p>
      <span className="view-link">See why and what to improve <Icon name="chevron_right" size={16} /></span>
    </button>
  );
}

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
        <p className="muted">Your marks and answers fit both almost equally ({best.career.match}% and {best.runnerUp.career.match}%). {canChoose ? 'Which one interests you more?' : 'Ask your child to choose the one they prefer.'}</p>
        {canChoose && <div className="two-col">{[best, best.runnerUp].map((f) => <Button key={f.field} variant="secondary" disabled={busy} onClick={() => choose(f.field)}>{f.label}</Button>)}</div>}
        {err && <p className="field-error">{err}</p>}
      </div>
    );
  }
  return (
    <div className="card highlight">
      <div className="row row-top">
        <Badge icon="star" size={48} tone="green" />
        <div className="grow stack-sm">
          <span className="label-caps">Your best field</span>
          <h2 style={{ fontSize: 22 }}>{best.label}</h2>
          <span className="match">Recommended career: {best.career.name} · {best.career.match}% match</span>
        </div>
      </div>
      <AdmissionLine c={best.career} />
      {best.skipped && (
        <p className="small">{best.skipped.name} is your top interest in this field, but {(admissionText(best.skipped) || '').replace(/^./, (ch) => ch.toLowerCase()).replace(/\.$/, '')}. {best.career.name} is recommended because admission is realistic.</p>
      )}
      {best.runnerUp && <p className="muted small">Ahead of {best.runnerUp.label} ({best.runnerUp.career.match}%){best.reasons.length ? ` because ${best.reasons.join(', ')}.` : '.'}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Recommendations
export function Recommendations() {
  const navigate = useNavigate();
  const { loading, error, data, reload, recs, ready, studentId } = useRecommendations();
  const { profile } = useAuth();
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? recs : recs.slice(0, 5);

  let body;
  if (error) body = <ErrorState title="Couldn't load recommendations" text="Check your internet connection and try again. Your answers are saved." onRetry={reload} />;
  else if (loading) body = <Skeleton cards={3} message="Working out your best career matches…" />;
  else if (!ready) body = <NotReady data={data} studentId={studentId} />;
  else body = (
    <>
      {!isParentComplete(data.parent) && (
        <InfoBox tone="warn">The parent questionnaire is not filled yet, so parent preference counts as neutral (50). {profile.role === 'parent' ? <button className="link-btn" onClick={() => navigate('/parent-questionnaire')}>Fill it now</button> : 'Ask your parent to link to your account and fill it from theirs.'}</InfoBox>
      )}
      <BestFieldCard best={bestField(recs, data.assessment?.answers)} canChoose={profile.role === 'student'}
        onChoose={async (field) => { await saveAssessment(studentId, { ...data.assessment.answers, tiebreak: field }, true); reload(); }} />
      <div className="card-head"><h2>All careers ranked for you</h2><span className="small muted">Aggregate used: {overallPercent(data.academic)}%</span></div>
      <div className="grid-2">
        {list.map((c, i) => <CareerCard key={c.slug} c={c} rank={i + 1} onClick={() => navigate(`/careers/${c.slug}`)} />)}
      </div>
      {recs.length > 5 && <Button variant="secondary" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show top 5 only' : `Show all ${recs.length} careers`}</Button>}
      <InfoBox>Match % measures how well a career <b>suits</b> you. It is not confirmed admission — universities decide admission using their own merit and entry tests. <Link to="/methodology">How scores are calculated</Link></InfoBox>
    </>
  );
  return (
    <Screen title="Career recommendations" subtitle="Based on your marks, assessment answers, admission chances and parent input."
      actions={ready && <Button variant="secondary" onClick={() => navigate('/compare')}><Icon name="compare_arrows" size={16} />Compare careers</Button>}>
      {body}
    </Screen>
  );
}

function Section({ title, icon, children }) {
  return (
    <div className="card">
      <div className="row"><Badge icon={icon} size={32} /><h3>{title}</h3></div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- Career details
export function CareerDetails() {
  const { slug } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { loading, error, reload, recs, ready, data, studentId } = useRecommendations();
  const c = recs.find((r) => r.slug === slug);

  if (error) return <Screen title="Career details"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="Career details"><Skeleton cards={2} /></Screen>;
  if (!c) return <Screen title="Career details"><EmptyState title="Career not found" action="Back to careers" onAction={() => navigate('/careers')} /></Screen>;

  return (
    <Screen title={c.name} eyebrow={FIELDS[c.field]} subtitle={c.description}
      actions={<Button onClick={() => navigate(`/universities?program=${encodeURIComponent(c.program)}`)}><Icon name="account_balance" size={16} />Find universities</Button>}>
      <FieldCover field={c.field} title={`${FIELDS[c.field]} · ${c.program}`} height={120}>
        {ready && <span className="cover-score"><b>{c.match}%</b> match</span>}
      </FieldCover>
      {ready ? (
        <div className="grid-2">
          <div className="card">
            <div className="row">
              <ProgressRing value={c.match} size={84} stroke={8} color={c.streamOk ? 'var(--primary)' : 'var(--red)'} />
              <div className="stack-sm"><span className={`pill ${levelTone(c)}`} style={{ alignSelf: 'flex-start' }}>{c.level}</span><h3>Suitability score</h3><p className="small muted">Weighted total of the factors below{c.cvBonus ? ` + ${c.cvBonus.toFixed(1)} CV points` : ''}{c.bonus ? ' + 5 tie-break points' : ''}{!c.streamOk ? ' × 0.4 (required subjects missing)' : ''}.</p></div>
            </div>
            <FactorBars c={c} />
            <Link to="/methodology" className="small">How is this calculated?</Link>
          </div>
          <div className="card">
            <h3>Admission eligibility (separate from suitability)</h3>
            <AdmissionLine c={c} />
            {c.admission?.status === 'unknown' && <p className="muted small">Add your marks to check eligibility.</p>}
            {c.admission?.eligible?.length > 0 && <p className="small muted">e.g. {c.admission.eligible.slice(0, 5).map((u) => u.short_name).join(', ')}</p>}
            <p className="small muted">Based on listed minimum merit (sample data). Entry tests and official merit lists decide final admission.</p>
          </div>
        </div>
      ) : <NotReady data={data} studentId={studentId} />}

      {ready && (
        <div className="grid-2">
          <Section title="Why this is recommended" icon="idea">
            <ul className="muted">{c.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            {c.matchedAnswers.length > 0 && (
              <>
                <span className="label-caps">Your matching answers</span>
                <div className="row-wrap">{c.matchedAnswers.map((a) => <Chip key={a} static>{a}</Chip>)}</div>
              </>
            )}
          </Section>
          <Section title="Academic strengths & areas to improve" icon="trending">
            <div className="stack-sm">
              {c.keyMarks.map((k) => (
                <div className="factor" key={k.name}><span className="factor-name">{k.name}</span><Progress value={k.pct ?? 0} thin tone={k.pct >= 70 ? 'green' : 'amber'} /><span className="factor-val">{k.pct === null ? '—' : `${k.pct}%`}</span></div>
              ))}
            </div>
            {c.improve.length ? <ul className="muted small">{c.improve.map((t) => <li key={t}>{t}</li>)}</ul> : <p className="small" style={{ color: 'var(--green)', fontWeight: 600 }}>No major gaps found for this career.</p>}
          </Section>
        </div>
      )}

      <div className="grid-3">
        <Section title="Required subjects" icon="book"><div className="row-wrap">{c.key_subjects.map((s) => <Chip key={s} static>{s}</Chip>)}</div>{c.requiredText && <p className="small muted">Intermediate group needed: {c.requiredText}</p>}</Section>
        <Section title="Required skills" icon="target">
          <div className="row-wrap">{c.skills.map((s) => <Chip key={s} static>{s}</Chip>)}</div>
          {profile.role === 'student' && <Button variant="ghost" size="small" onClick={() => navigate(`/skills?career=${c.slug}`)}>Open skill roadmap →</Button>}
        </Section>
        <Section title="Education path" icon="school"><p className="muted">{c.education_path}</p><p className="small"><b>Degree:</b> {c.program}</p></Section>
      </div>
      <div className="grid-3">
        <Section title="Career opportunities" icon="work"><ul className="muted">{c.opportunities.map((o) => <li key={o}>{o}</li>)}</ul></Section>
        <Section title="Advantages & challenges" icon="scale"><p className="muted small"><b>+</b> {c.advantages}</p><p className="muted small"><b>–</b> {c.challenges}</p></Section>
        <Section title="Future scope" icon="trending"><p className="muted">{c.future_scope}</p></Section>
      </div>
      <div className="row-wrap">
        <Button variant="secondary" onClick={() => navigate(`/compare?a=${c.slug}`)}><Icon name="compare_arrows" size={16} />Compare with another career</Button>
        {profile.role === 'student' && <Button variant="secondary" onClick={() => navigate(`/mock/${c.field}`)}><Icon name="checklist" size={16} />Take a free mock test</Button>}
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------- Compare (2 or 3 careers)
export function Compare() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { loading, error, reload, recs, ready } = useRecommendations();
  const [picked, setPicked] = useState(() => [params.get('a'), params.get('b'), params.get('c')].filter(Boolean));

  if (error) return <Screen title="Compare careers"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading) return <Screen title="Compare careers"><Skeleton cards={2} /></Screen>;
  if (recs.length < 2) return <Screen title="Compare careers"><EmptyState title="Nothing to compare yet" /></Screen>;

  // Fill up to two columns with the top-ranked careers not already picked
  const slugs = [...picked.filter((s) => recs.some((r) => r.slug === s))];
  for (const r of recs) { if (slugs.length >= 2) break; if (!slugs.includes(r.slug)) slugs.push(r.slug); }
  const cols = slugs.map((s) => recs.find((r) => r.slug === s));
  const setCol = (i, slug) => { const next = [...slugs]; next[i] = slug; setPicked(next); };
  const addCol = () => { const r = recs.find((x) => !slugs.includes(x.slug)); if (r) setPicked([...slugs, r.slug]); };
  const removeCol = (i) => setPicked(slugs.filter((_, j) => j !== i));

  const rows = [
    ['Match', (c) => (ready ? <b>{c.match}% · {c.level}</b> : '—')],
    ['Admission', (c) => (ready ? admissionText(c) || '—' : '—')],
    ['Field', (c) => FIELDS[c.field]],
    ['Degree', (c) => c.program],
    ['Required education', (c) => c.education_path],
    ['Important subjects', (c) => c.key_subjects.join(', ')],
    ['Skills', (c) => c.skills.join(', ')],
    ['Job roles', (c) => c.opportunities.join(', ')],
    ['Future scope', (c) => c.future_scope],
    ['Advantages', (c) => c.advantages],
    ['Challenges', (c) => c.challenges],
  ];

  return (
    <Screen title="Compare careers" subtitle="Pick two or three careers to compare side by side.">
      <div className={`grid-${cols.length === 3 ? 3 : 2}`}>
        {cols.map((c, i) => (
          <div className="card flat" key={i}>
            <div className="row">
              <div className="grow"><Field><select value={c.slug} onChange={(e) => setCol(i, e.target.value)} aria-label={`Career ${i + 1}`}>
                {recs.filter((r) => r.slug === c.slug || !slugs.includes(r.slug)).map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
              </select></Field></div>
              {cols.length > 2 && <button className="icon-btn" aria-label="Remove column" onClick={() => removeCol(i)}><Icon name="close" size={18} /></button>}
            </div>
            {ready && <div className="row"><ProgressRing value={c.match} size={48} stroke={5} /><span className="small muted">{c.level}</span></div>}
          </div>
        ))}
      </div>
      {cols.length < 3 && <div><Button variant="secondary" size="small" onClick={addCol}><Icon name="add" size={16} />Add a third career</Button></div>}
      <div className="card flat table-wrap" style={{ padding: '4px 12px' }}>
        <table className="table compare">
          <thead><tr><th>Criteria</th>{cols.map((c) => <th key={c.slug} style={{ color: 'var(--primary)' }}>{c.name}</th>)}</tr></thead>
          <tbody>{rows.map(([k, f]) => <tr key={k}><td>{k}</td>{cols.map((c) => <td key={c.slug}>{f(c)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <InfoBox tone="info">Discuss these options with your parents and teachers before deciding.</InfoBox>
      <div className="row-wrap">{cols.map((c) => <Button key={c.slug} variant="secondary" size="small" onClick={() => navigate(`/universities?program=${encodeURIComponent(c.program)}`)}>Universities for {c.name}</Button>)}</div>
    </Screen>
  );
}
