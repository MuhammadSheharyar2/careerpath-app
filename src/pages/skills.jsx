// Skill gap analysis + progress tracking for recommended careers
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { useAuth } from '../lib/auth';
import { getStudentBundle, getSkillProgress, setSkillStatus, useLoad } from '../lib/data';
import { computeRecommendations, bestField, isAcademicComplete, isAssessmentComplete, skillGap, STATUS_LABEL } from '../lib/recommend';
import { isNative } from '../lib/supabase';
import { Screen, Button, Icon, Badge, InfoBox, ErrorState, EmptyState, Skeleton, Field, ProgressRing, Progress, useUI } from '../components/ui';

const open = (url) => (isNative ? Browser.open({ url }) : window.open(url, '_blank', 'noopener'));
const STATUS_TONE = { not_started: 'pill-neutral', in_progress: 'pill-close', completed: 'pill-ok' };

export function Skills() {
  const { studentId, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useUI();
  const [params, setParams] = useSearchParams();
  const readOnly = profile.role !== 'student';
  const { loading, error, data, reload } = useLoad(
    () => (studentId ? Promise.all([getStudentBundle(studentId), getSkillProgress(studentId)]) : Promise.resolve(null)),
    [studentId],
  );
  const [progress, setProgress] = useState(null);
  const [saving, setSaving] = useState('');

  const view = useMemo(() => {
    if (!data) return null;
    const [bundle, prog] = data;
    const ready = isAcademicComplete(bundle.academic) && isAssessmentComplete(bundle.assessment);
    const recs = ready ? computeRecommendations(bundle) : [];
    const best = ready ? bestField(recs, bundle.assessment.answers) : null;
    const suggested = recs.filter((r) => r.streamOk).slice(0, 3);
    return { bundle, prog, ready, recs, best, suggested };
  }, [data]);

  if (!studentId) return <Screen title="Skill gap & progress"><EmptyState icon="link" title="No child linked" action="Go to dashboard" onAction={() => navigate('/home')} /></Screen>;
  if (error) return <Screen title="Skill gap & progress"><ErrorState text={error} onRetry={reload} /></Screen>;
  if (loading || !view) return <Screen title="Skill gap & progress"><Skeleton cards={3} /></Screen>;

  const rows = progress ?? view.prog;
  const careers = view.bundle.careers;
  const slug = params.get('career') || view.best?.career?.slug || view.suggested[0]?.slug || careers[0]?.slug;
  const career = careers.find((c) => c.slug === slug) || careers[0];
  const gap = skillGap(career, view.bundle.cv?.skills, rows);
  const counts = gap.rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {});

  const update = async (skill, status) => {
    if (readOnly) return;
    setSaving(skill);
    const before = rows;
    const next = [...rows.filter((r) => !(r.career_slug === career.slug && r.skill === skill)), { career_slug: career.slug, skill, status, updated_at: new Date().toISOString() }];
    setProgress(next); // optimistic
    try { await setSkillStatus(studentId, career.slug, skill, status); toast(`${skill}: ${STATUS_LABEL[status]}`); }
    catch (e) { setProgress(before); toast(e.message.includes('skill_progress') ? 'Skill tracking needs database update 4 (see README).' : e.message, 'error'); }
    finally { setSaving(''); }
  };

  return (
    <Screen title="Skill gap & progress" subtitle={readOnly ? 'Your child’s skill development for their recommended careers.' : 'See what each career needs, learn with free resources and track your progress.'}>
      {!view.ready && <InfoBox tone="warn">Complete the academic record and assessment to see skills for <b>your</b> recommended careers. Until then you can explore any career.</InfoBox>}
      <div className="card">
        <div className="row row-top" style={{ flexWrap: 'wrap' }}>
          <ProgressRing value={gap.readiness} size={92} stroke={9} />
          <div className="grow stack-sm" style={{ minWidth: 220 }}>
            <span className="label-caps">Readiness for</span>
            <Field><select value={career.slug} onChange={(e) => setParams({ career: e.target.value })} aria-label="Career">
              {view.suggested.length > 0 && <optgroup label="Recommended for you">{view.suggested.map((c) => <option key={c.slug} value={c.slug}>{c.name} ({c.match}% match)</option>)}</optgroup>}
              <optgroup label="All careers">{careers.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</optgroup>
            </select></Field>
            <p className="small muted">Readiness = completed skills + half of in-progress skills, out of {gap.rows.length}. Only progress {readOnly ? 'your child' : 'you'} marked is counted.</p>
          </div>
        </div>
        <div className="grid-3" style={{ gap: 10 }}>
          {['completed', 'in_progress', 'not_started'].map((k) => (
            <div key={k} className="row" style={{ gap: 8 }}><span className={`pill ${STATUS_TONE[k]}`}>{STATUS_LABEL[k]}</span><b>{counts[k] || 0}</b></div>
          ))}
        </div>
      </div>

      <div className="stack">
        {gap.rows.map((r, i) => (
          <div className="card" key={r.skill}>
            <div className="card-head" style={{ flexWrap: 'wrap' }}>
              <div className="row"><span className={`step-num`} style={r.status === 'completed' ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' } : undefined}>{r.status === 'completed' ? <Icon name="check" size={16} /> : i + 1}</span>
                <div><h3>{r.skill}</h3>{r.listed && <span className="small" style={{ color: 'var(--teal)', fontWeight: 650 }}>Listed in your CV — mark it completed if you are confident</span>}</div></div>
              {readOnly ? <span className={`pill ${STATUS_TONE[r.status]}`}>{STATUS_LABEL[r.status]}</span> : (
                <div className="tabs" role="radiogroup" aria-label={`${r.skill} status`}>
                  {Object.entries(STATUS_LABEL).map(([k, l]) => (
                    <button key={k} role="radio" aria-checked={r.status === k} disabled={saving === r.skill} className={`tab${r.status === k ? ' active' : ''}`} onClick={() => update(r.skill, k)}>{l}</button>
                  ))}
                </div>
              )}
            </div>
            {r.topics?.length > 0 && (
              <div className="stack-sm"><span className="label-caps">Learning topics</span><ul className="muted">{r.topics.map((t) => <li key={t}>{t}</li>)}</ul></div>
            )}
            {r.resources?.length > 0 && (
              <div className="row-wrap">{r.resources.map((x) => <Button key={x.url} variant="secondary" size="small" onClick={() => open(x.url)}><Icon name="open_in_new" size={14} />{x.title}</Button>)}</div>
            )}
          </div>
        ))}
      </div>

      <div className="card tint">
        <div className="row row-top"><Badge icon="route" size={40} tone="white" /><div className="grow stack-sm"><h3>Suggested roadmap</h3>
          <ol className="muted small" style={{ margin: 0, paddingLeft: 18 }}>
            <li>Months 1–2: start the first two skills above (“In progress”).</li>
            <li>Months 3–4: finish them and begin the remaining skills.</li>
            <li>Before admissions: practise the entry test ({career.field === 'medical' ? 'MDCAT' : career.field === 'business' ? 'university aptitude test' : 'ECAT / NET / NAT'}) with mock tests.</li>
            <li>Keep this page updated — your readiness score is saved and visible to your linked parent.</li>
          </ol></div></div>
        {!readOnly && <div><Button variant="secondary" onClick={() => navigate(`/mock/${career.field}`)}><Icon name="checklist" size={16} />Practise a mock test</Button></div>}
      </div>
      <Progress value={gap.readiness} tone="green" />
    </Screen>
  );
}
