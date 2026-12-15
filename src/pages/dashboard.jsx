// Student dashboard and parent dashboard
import { useMemo } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getStudentBundle, getSavedIds, getSkillProgress, useLoad } from '../lib/data';
import {
  computeRecommendations, bestField, overallPercent, isAcademicComplete, isAssessmentComplete, isParentComplete, skillGap, FIELDS, formatPKR, yearlyBudget,
} from '../lib/recommend';
import {
  Screen, Button, Icon, Badge, Chip, InfoBox, Progress, ProgressRing, StatCard, ErrorState, Skeleton, SectionTitle,
} from '../components/ui';
import { LinkChildCard } from './student';

async function loadDashboard(studentId, withSaved) {
  const [bundle, saved, progress] = await Promise.all([
    getStudentBundle(studentId),
    withSaved ? getSavedIds(studentId) : Promise.resolve([]),
    getSkillProgress(studentId),
  ]);
  return { ...bundle, saved, progress };
}

const when = (d) => {
  if (!d) return '';
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 30 ? `${days} days ago` : new Date(d).toLocaleDateString();
};

function useDashboard(studentId, isStudent) {
  const res = useLoad(() => (studentId ? loadDashboard(studentId, isStudent) : Promise.resolve(null)), [studentId]);
  const view = useMemo(() => {
    const d = res.data;
    if (!d) return null;
    const ready = isAcademicComplete(d.academic) && isAssessmentComplete(d.assessment);
    const recs = ready ? computeRecommendations(d) : [];
    const best = ready ? bestField(recs, d.assessment?.answers) : null;
    const top = best?.career || recs[0];
    const gap = top ? skillGap(top, d.cv?.skills, d.progress) : null;
    const steps = [
      { key: 'academic', label: 'Academic records', text: 'Matric / Intermediate marks', icon: 'school', to: '/academic', done: isAcademicComplete(d.academic) },
      { key: 'assessment', label: 'Career assessment', text: '13 questions, about 5 minutes', icon: 'assignment', to: '/assessment', done: isAssessmentComplete(d.assessment) },
      { key: 'parent', label: 'Parent questionnaire', text: 'Preferences, budget and city', icon: 'people', to: '/parent-questionnaire', done: isParentComplete(d.parent) },
    ];
    const activity = [
      d.academic?.updated_at && ['school', 'Academic record updated', d.academic.updated_at],
      d.assessment?.updated_at && ['assignment', d.assessment.completed ? 'Career assessment completed' : 'Assessment progress saved', d.assessment.updated_at],
      d.parent?.updated_at && ['people', 'Parent questionnaire saved', d.parent.updated_at],
      d.cv?.updated_at && ['file', 'CV & skills updated', d.cv.updated_at],
      ...d.progress.slice().sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 3).map((p) => ['target', `${p.skill}: ${p.status.replace('_', ' ')}`, p.updated_at]),
    ].filter(Boolean).sort((a, b) => String(b[2]).localeCompare(String(a[2]))).slice(0, 5);
    return { ...d, ready, recs, best, top, gap, steps, activity, percent: overallPercent(d.academic) };
  }, [res.data]);
  return { ...res, view };
}

function StepsCard({ steps, isParent, onGo }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Profile completion</h2><p className="small muted">{done === 3 ? 'All steps complete — recommendations are fully personalised.' : 'Complete all three steps for the best recommendations.'}</p></div>
        <ProgressRing value={(done / 3) * 100} size={60} stroke={7} />
      </div>
      <div className="steps">
        {steps.map((s, i) => (
          <button key={s.key} type="button" className={`step${s.done ? ' done' : ''}`} onClick={() => onGo(s.to)}>
            <span className="step-num">{s.done ? <Icon name="check" size={16} /> : i + 1}</span>
            <span className="grow stack-sm" style={{ gap: 0 }}><b>{s.label}</b><span className="small muted">{s.text}</span></span>
            <span className={`pill ${s.done ? 'pill-ok' : 'pill-neutral'}`}>{s.done ? 'Done' : isParent && s.key !== 'parent' ? 'Student' : 'To do'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function TopCareers({ view, onGo }) {
  if (!view.ready) {
    return (
      <div className="card">
        <h2>Recommended careers</h2>
        <InfoBox>Recommendations appear after the academic record and career assessment are complete.</InfoBox>
        <Button variant="secondary" onClick={() => onGo(isAcademicComplete(view.academic) ? '/assessment' : '/academic')}>Continue setup</Button>
      </div>
    );
  }
  return (
    <div className="card">
      <SectionTitle title="Recommended careers" action="View all" onAction={() => onGo('/careers')} />
      {view.best && !view.best.needsTiebreak && (
        <div className="infobox infobox-success"><Icon name="star" size={18} /><span>Best field: <b>{view.best.label}</b> — top career <b>{view.best.career.name}</b>.</span></div>
      )}
      {view.recs.slice(0, 3).map((c) => (
        <button type="button" key={c.slug} className="list-row" onClick={() => onGo(`/careers/${c.slug}`)}>
          <Badge icon="work" size={36} />
          <span className="grow stack-sm" style={{ gap: 2 }}>
            <span className="list-row-label">{c.name}</span>
            <Progress value={c.match} thin />
          </span>
          <span className="match nowrap">{c.match}%</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Student
function StudentDashboard() {
  const { profile, studentId } = useAuth();
  const navigate = useNavigate();
  const { loading, error, reload, view } = useDashboard(studentId, true);
  const first = profile.full_name?.split(' ')[0] || 'there';

  let body;
  if (error) body = <ErrorState title="Couldn't load your dashboard" text={error} onRetry={reload} />;
  else if (loading || !view) body = <Skeleton cards={3} message="Loading your dashboard…" />;
  else {
    const doneSteps = view.steps.filter((s) => s.done).length;
    const next = view.steps.find((s) => !s.done);
    body = (
      <>
        {next && (
          <div className="card tint">
            <div className="row row-top">
              <Badge icon={next.icon} size={44} tone="white" />
              <div className="grow stack-sm"><span className="label-caps">Next step</span><h2>{next.label}</h2><p className="muted">{next.text}</p></div>
            </div>
            <div><Button onClick={() => navigate(next.to)}>Continue <Icon name="chevron_right" size={16} /></Button></div>
          </div>
        )}
        <div className="grid-4">
          <StatCard icon="calculator" label="Academic percentage" value={view.percent !== null ? `${view.percent}%` : '—'} hint={view.percent !== null ? 'Intermediate if entered, else Matric' : 'Add your marks'} onClick={() => navigate('/academic')} />
          <StatCard icon="assignment" tone="violet" label="Assessment" value={isAssessmentComplete(view.assessment) ? 'Done' : `${Object.keys(view.assessment?.answers || {}).filter((k) => k !== 'tiebreak').length}/${view.questions.length}`} hint="Questions answered" onClick={() => navigate('/assessment')} />
          <StatCard icon="bookmark" tone="amber" label="Saved universities" value={view.saved.length} hint="Your shortlist" onClick={() => navigate('/saved')} />
          <StatCard icon="target" tone="green" label="Skill readiness" value={view.gap ? `${view.gap.readiness}%` : '—'} hint={view.top ? `for ${view.top.name}` : 'After recommendations'} onClick={() => navigate('/skills')} />
        </div>
        <div className="grid-2">
          <StepsCard steps={view.steps} onGo={navigate} />
          <TopCareers view={view} onGo={navigate} />
        </div>
        <div className="grid-2">
          <div className="card">
            <h2>Your profile</h2>
            <div className="stack-sm">
              {[['Education level', { matric: 'Matric / SSC', inter_part1: 'Intermediate Part-I', inter_complete: 'Intermediate completed', a_levels: 'O / A Levels', other: 'Other' }[profile.education_level] || 'Not set'],
                ['City', profile.city || 'Not set'], ['College / school', profile.institution || 'Not set'],
                ['Parent questionnaire', isParentComplete(view.parent) ? 'Submitted' : 'Not filled yet'],
                ['Family budget (yearly)', yearlyBudget(view.parent) ? formatPKR(yearlyBudget(view.parent)) : 'Not given']].map(([k, v]) => (
                <div className="row between" key={k} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span className="muted">{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>
              ))}
            </div>
            <Button variant="secondary" onClick={() => navigate('/profile')}>Edit profile</Button>
          </div>
          <div className="card">
            <h2>Recent activity</h2>
            {view.activity.length === 0 ? <p className="muted">No activity yet. Start with your academic record.</p> : view.activity.map(([icon, text, at]) => (
              <div className="row" key={text + at}><Badge icon={icon} size={32} /><span className="grow">{text}</span><span className="small muted nowrap">{when(at)}</span></div>
            ))}
          </div>
        </div>
        <div className="card">
          <h2>Quick actions</h2>
          <div className="row-wrap">
            {[['/careers', 'work', 'View recommendations'], ['/compare', 'compare_arrows', 'Compare careers'], ['/universities', 'account_balance', 'Find universities'], ['/skills', 'target', 'Skill roadmap'], ['/cv', 'file', 'Update CV & skills'], ['/mock', 'checklist', 'Practice test']].map(([to, icon, l]) => (
              <Button key={to} variant="secondary" size="small" onClick={() => navigate(to)}><Icon name={icon} size={16} />{l}</Button>
            ))}
          </div>
        </div>
        {doneSteps === 3 && <p className="small muted center-text">Recommendations are guidance, not a final decision.</p>}
      </>
    );
  }
  return <Screen title={`Welcome, ${first}`} eyebrow="Student dashboard" subtitle="Your career guidance at a glance." back={false}>{body}</Screen>;
}

// ---------------------------------------------------------------- Parent
function ParentDashboard() {
  const { profile, studentId, activeChild, kids, setActiveChild } = useAuth();
  const navigate = useNavigate();
  const { loading, error, reload, view } = useDashboard(studentId, false);
  const first = profile.full_name?.split(' ')[0] || 'there';
  const child = activeChild?.full_name?.split(' ')[0];

  if (!studentId) {
    return (
      <Screen title={`Welcome, ${first}`} eyebrow="Parent dashboard" subtitle="Link your child’s account to follow their career guidance." back={false} narrow>
        <div className="grid-3">
          {[['link', 'Link your child', 'Ask for the private code on their Profile page.'], ['assignment', 'Share preferences', 'Fields you prefer, budget, city and hostel.'], ['work', 'See results', 'Recommendations that respect your budget.']].map(([i, t, d]) => (
            <div className="card flat" key={t}><Badge icon={i} size={40} /><h3>{t}</h3><p className="small muted">{d}</p></div>
          ))}
        </div>
        <LinkChildCard />
        <InfoBox tone="info">For privacy, you can only see children who gave you their code. Your child can remove the link at any time.</InfoBox>
      </Screen>
    );
  }

  let body;
  if (error) body = <ErrorState title="Couldn't load the dashboard" text={error} onRetry={reload} />;
  else if (loading || !view) body = <Skeleton cards={3} message={`Loading ${child}'s progress…`} />;
  else {
    body = (
      <>
        {!isParentComplete(view.parent) && (
          <div className="card tint">
            <div className="row row-top"><Badge icon="assignment" size={44} tone="white" /><div className="grow stack-sm"><span className="label-caps">Your input is needed</span><h2>Fill the parent questionnaire</h2><p className="muted">Six simple questions about preferred fields, budget, city and hostel. It takes about 2 minutes.</p></div></div>
            <div><Button onClick={() => navigate('/parent-questionnaire')}>Start questionnaire</Button></div>
          </div>
        )}
        <div className="grid-4">
          <StatCard icon="calculator" label={`${child}'s percentage`} value={view.percent !== null ? `${view.percent}%` : '—'} hint="Latest academic result" onClick={() => navigate('/academic')} />
          <StatCard icon="assignment" tone="violet" label="Assessment" value={isAssessmentComplete(view.assessment) ? 'Done' : 'Pending'} hint="Completed by the student" />
          <StatCard icon="wallet" tone="amber" label="Yearly budget" value={yearlyBudget(view.parent) ? formatPKR(yearlyBudget(view.parent)) : '—'} hint="From your questionnaire" onClick={() => navigate('/parent-questionnaire')} />
          <StatCard icon="target" tone="green" label="Skill readiness" value={view.gap ? `${view.gap.readiness}%` : '—'} hint={view.top ? `for ${view.top.name}` : 'After recommendations'} onClick={() => navigate('/skills')} />
        </div>
        <div className="grid-2">
          <StepsCard steps={view.steps} isParent onGo={navigate} />
          <TopCareers view={view} onGo={navigate} />
        </div>
        <div className="grid-2">
          <div className="card">
            <h2>Your preferences</h2>
            {isParentComplete(view.parent) ? (
              <div className="stack-sm">
                <div className="row-wrap">{view.parent.preferred_fields.map((f) => <Chip key={f} static>{FIELDS[f]}</Chip>)}</div>
                <p className="muted">City: <b>{view.parent.preferred_city || 'Any'}</b> · Hostel: <b>{view.parent.hostel_needed === null ? '—' : view.parent.hostel_needed ? 'Needed' : 'Not needed'}</b></p>
              </div>
            ) : <p className="muted">Not filled yet.</p>}
            <Button variant="secondary" onClick={() => navigate('/parent-questionnaire')}>{isParentComplete(view.parent) ? 'Edit answers' : 'Fill now'}</Button>
          </div>
          <div className="card">
            <h2>Recent activity</h2>
            {view.activity.length === 0 ? <p className="muted">{child} hasn’t started yet.</p> : view.activity.map(([icon, text, at]) => (
              <div className="row" key={text + at}><Badge icon={icon} size={32} /><span className="grow">{text}</span><span className="small muted nowrap">{when(at)}</span></div>
            ))}
          </div>
        </div>
      </>
    );
  }
  return (
    <Screen title={`Welcome, ${first}`} eyebrow="Parent dashboard" subtitle={`You are viewing ${activeChild?.full_name}'s guidance.`} back={false}
      actions={kids.length > 1 && (
        <div className="tabs">{kids.map((k) => <button key={k.id} className={`tab${k.id === activeChild?.id ? ' active' : ''}`} onClick={() => setActiveChild(k.id)}>{k.full_name.split(' ')[0]}</button>)}</div>
      )}>
      {body}
    </Screen>
  );
}

export function Home() {
  const { profile } = useAuth();
  if (profile.role === 'admin') return <Navigate to="/admin" replace />;
  return profile.role === 'parent' ? <ParentDashboard /> : <StudentDashboard />;
}
