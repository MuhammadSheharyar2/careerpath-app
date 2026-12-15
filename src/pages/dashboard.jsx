// Student dashboard and parent dashboard
import { useMemo } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { getStudentBundle, getSavedIds, getSkillProgress, useLoad } from '../lib/data';
import {
  computeRecommendations, bestField, overallPercent, isAcademicComplete, isAssessmentComplete, isParentComplete, skillGap, FIELDS, formatPKR, yearlyBudget,
  scoreUniversity, percent as pctOf, STATUS_LABEL,
} from '../lib/recommend';
import {
  Screen, Button, Icon, Badge, Chip, InfoBox, Progress, ProgressRing, StatCard, ErrorState, Skeleton, SectionTitle,
} from '../components/ui';
import { WelcomeArt, FieldCover, UniMonogram, BarChart, CountUp } from '../components/art';
import { SampleBadge } from './universities';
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
    const pct = overallPercent(d.academic);
    // top universities, scored exactly like the Universities page
    const others = recs.filter((r) => top && r.slug !== top.slug && r.streamOk).slice(0, 3).map((r) => r.program);
    const unis = top ? (d.universities || [])
      .map((u) => ({ u, score: scoreUniversity(u, { topProgram: top.program, otherPrograms: others, percent: pct, parent: d.parent }) }))
      .filter((x) => x.score.parts.program > 0)
      .sort((a, b) => b.score.score - a.score.score)
      .slice(0, 3) : [];
    // subject-wise marks for the chart (latest level that has subjects)
    const subjects = d.academic?.subjects || [];
    const level = subjects.some((s) => s.level === 'inter') ? 'inter' : 'matric';
    const chart = subjects.filter((s) => (s.level || 'matric') === level && s.total > 0)
      .map((s) => ({ label: s.name, value: pctOf(s.obtained, s.total) ?? 0 }))
      .map((x) => ({ ...x, tone: x.value >= 80 ? 'green' : x.value >= 60 ? '' : 'amber' }));
    const steps = [
      { key: 'academic', label: 'Academic records', text: 'Matric / Intermediate marks', icon: 'school', to: '/academic', done: isAcademicComplete(d.academic) },
      { key: 'assessment', label: 'Career assessment', text: '13 questions, about 5 minutes', icon: 'assignment', to: '/assessment', done: isAssessmentComplete(d.assessment) },
      { key: 'parent', label: 'Parent questionnaire', text: isStudent ? 'Filled by your parent from their own account' : 'Preferences, budget and city', icon: 'people', to: isStudent ? null : '/parent-questionnaire', done: isParentComplete(d.parent) },
    ];
    const activity = [
      d.academic?.updated_at && ['school', 'Academic record updated', d.academic.updated_at],
      d.assessment?.updated_at && ['assignment', d.assessment.completed ? 'Career assessment completed' : 'Assessment progress saved', d.assessment.updated_at],
      d.parent?.updated_at && ['people', 'Parent questionnaire saved', d.parent.updated_at],
      d.cv?.updated_at && ['file', 'CV & skills updated', d.cv.updated_at],
      ...d.progress.slice().sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 3).map((p) => ['target', `${p.skill}: ${STATUS_LABEL[p.status] || p.status}`, p.updated_at]),
    ].filter(Boolean).sort((a, b) => String(b[2]).localeCompare(String(a[2]))).slice(0, 5);
    return { ...d, ready, recs, best, top, gap, steps, activity, percent: pct, unis, chart, chartLevel: level };
  }, [res.data]);
  return { ...res, view };
}

// ---------------------------------------------------------------- shared cards
function Welcome({ eyebrow, title, text, steps, isParent, onGo }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done && s.to && (!isParent || s.key === 'parent')) || steps.find((s) => !s.done);
  return (
    <section className="welcome">
      <div className="stack">
        <div className="welcome-row">
          <ProgressRing value={(done / 3) * 100} size={72} stroke={8} color="#E879F9" />
          <div className="stack-sm grow">
            <span className="eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p>{text}</p>
          </div>
        </div>
        {next ? (
          <div className="welcome-next">
            <Badge icon={next.icon} size={40} tone="white" />
            <div className="grow stack-sm" style={{ gap: 0 }}>
              <span className="label-caps">{isParent && next.key !== 'parent' ? 'Waiting for your child' : 'Next step'}</span>
              <b>{next.label}</b>
            </div>
            {next.to && (!isParent || next.key === 'parent') && <Button onClick={() => onGo(next.to)}>Continue <Icon name="chevron_right" size={16} /></Button>}
          </div>
        ) : (
          <div className="welcome-next"><Icon name="check_circle" size={22} color="#E879F9" /><b className="grow">Profile complete — recommendations are fully personalised.</b></div>
        )}
      </div>
      <WelcomeArt />
    </section>
  );
}

function StepsCard({ steps, isParent, onGo }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Profile completion</h2><p className="small muted">{done === 3 ? 'All steps complete.' : 'Complete all three steps for the best recommendations.'}</p></div>
        <span className="pill pill-info">{done}/3</span>
      </div>
      <div className="steps">
        {steps.map((s, i) => (
          <button key={s.key} type="button" className={`step${s.done ? ' done' : ''}`} onClick={() => s.to && onGo(s.to)} disabled={!s.to} style={s.to ? undefined : { cursor: 'default' }}>
            <span className="step-num">{s.done ? <Icon name="check" size={16} /> : i + 1}</span>
            <span className="grow stack-sm" style={{ gap: 0 }}><b>{s.label}</b><span className="small muted">{s.text}</span></span>
            <span className={`pill ${s.done ? 'pill-ok' : 'pill-neutral'}`}>{s.done ? 'Done' : isParent && s.key !== 'parent' ? 'Student' : !isParent && s.key === 'parent' ? 'Parent' : 'To do'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MarksCard({ view, who = 'Your', onGo }) {
  const a = view.academic;
  const m = a ? pctOf(a.matric_obtained, a.matric_total) : null;
  const i = a ? pctOf(a.inter_obtained, a.inter_total) : null;
  return (
    <div className="card">
      <SectionTitle title="Academic performance" action={onGo ? 'Open' : undefined} onAction={onGo ? () => onGo('/academic') : undefined} />
      {!isAcademicComplete(a) ? (
        <>
          <p className="muted">{who === 'Your' ? 'Add your marks or scan your DMC to see your performance here.' : 'Marks have not been entered yet.'}</p>
          {onGo && who === 'Your' && <div><Button variant="secondary" onClick={() => onGo('/academic')}><Icon name="scan" size={16} />Add marks</Button></div>}
        </>
      ) : (
        <>
          <div className="row-wrap" style={{ gap: 12 }}>
            {m !== null && <div className="calc" style={{ flex: 1, minWidth: 130 }}><span className="label-caps">Matric</span><b className="calc-big"><CountUp value={m} suffix="%" /></b><span className="small muted">{a.matric_obtained} / {a.matric_total}</span></div>}
            {i !== null && <div className="calc" style={{ flex: 1, minWidth: 130 }}><span className="label-caps">Intermediate</span><b className="calc-big"><CountUp value={i} suffix="%" /></b><span className="small muted">{a.inter_obtained} / {a.inter_total}</span></div>}
          </div>
          {view.chart.length > 0 && (<>
            <span className="label-caps">{view.chartLevel === 'inter' ? 'Intermediate' : 'Matric'} — subject-wise</span>
            <BarChart data={view.chart} />
          </>)}
        </>
      )}
    </div>
  );
}

function TopCareers({ view, onGo }) {
  if (!view.ready) {
    return (
      <div className="card">
        <h2>Recommended careers</h2>
        <InfoBox>Recommendations appear after the academic record and career assessment are complete.</InfoBox>
        <div><Button variant="secondary" onClick={() => onGo(isAcademicComplete(view.academic) ? '/assessment' : '/academic')}>Continue setup</Button></div>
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
        <button type="button" key={c.slug} className="career-mini" onClick={() => onGo(`/careers/${c.slug}`)}>
          <FieldCover field={c.field} height={64} />
          <span className="grow stack-sm" style={{ gap: 4 }}>
            <b>{c.name}</b>
            <span className="small muted">{FIELDS[c.field]} · {c.level}</span>
            <Progress value={c.match} thin />
          </span>
          <b className="match nowrap" style={{ fontSize: 18 }}>{c.match}%</b>
        </button>
      ))}
    </div>
  );
}

function TopUniversities({ view, onGo }) {
  return (
    <div className="card">
      <SectionTitle title="Recommended universities" action="See all" onAction={() => onGo('/universities')} />
      {!view.unis.length ? <p className="muted">{view.ready ? 'No listed university offers the recommended degree yet.' : 'Appears after your recommendations are ready.'}</p>
        : view.unis.map(({ u, score }) => (
          <button type="button" key={u.id} className="uni-row" onClick={() => onGo(`/universities/${u.id}`)}>
            <UniMonogram name={u.name} short={u.short_name} size={44} />
            <span className="grow stack-sm" style={{ gap: 2 }}>
              <b className="ellipsis">{u.short_name || u.name}</b>
              <span className="small muted ellipsis">{u.city}{u.sector ? ` · ${u.sector === 'public' ? 'Public' : 'Private'}` : ''}</span>
              <SampleBadge u={u} />
            </span>
            <span className="stack-sm" style={{ alignItems: 'flex-end', gap: 0 }}><b className="match" style={{ fontSize: 16 }}>{score.score}</b><span className="small muted">fit score</span></span>
          </button>
        ))}
    </div>
  );
}

function SkillsCard({ view, onGo }) {
  if (!view.gap) return null;
  return (
    <div className="card">
      <SectionTitle title="Skill gap" action="Roadmap" onAction={() => onGo('/skills')} />
      <div className="row"><ProgressRing value={view.gap.readiness} size={58} stroke={7} /><div className="grow"><b>{view.top.name}</b><p className="small muted">Readiness based on skills you completed or are learning.</p></div></div>
      <div>
        {view.gap.rows.slice(0, 4).map((r) => (
          <div className="skill-chip" key={r.skill}>
            <Icon name={r.status === 'completed' ? 'check_circle' : r.status === 'in_progress' ? 'clock' : 'target'} size={18} color={r.status === 'completed' ? 'var(--green)' : r.status === 'in_progress' ? 'var(--amber)' : 'var(--subtle)'} />
            <span className="grow">{r.skill}</span>
            <span className={`pill ${r.status === 'completed' ? 'pill-ok' : r.status === 'in_progress' ? 'pill-close' : 'pill-neutral'}`}>{STATUS_LABEL[r.status]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Activity({ items, empty }) {
  return (
    <div className="card">
      <h2>Recent activity</h2>
      {items.length === 0 ? <p className="muted">{empty}</p> : (
        <div className="timeline">
          {items.map(([icon, text, at]) => (
            <div className="tl-item" key={text + at}><Badge icon={icon} size={34} /><span style={{ paddingTop: 6 }}>{text}</span><span className="small muted nowrap" style={{ paddingTop: 7 }}>{when(at)}</span></div>
          ))}
        </div>
      )}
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
    const answered = Object.keys(view.assessment?.answers || {}).filter((k) => k !== 'tiebreak').length;
    body = (
      <>
        <Welcome eyebrow="Student dashboard" title={`Welcome back, ${first}`} text="Your career guidance at a glance." steps={view.steps} onGo={navigate} />
        <div className="grid-4">
          <StatCard icon="calculator" label="Academic percentage" value={view.percent !== null ? <CountUp value={view.percent} suffix="%" /> : '—'} hint={view.percent !== null ? 'Intermediate if entered, else Matric' : 'Add your marks'} onClick={() => navigate('/academic')} />
          <StatCard icon="assignment" tone="violet" label="Assessment" value={isAssessmentComplete(view.assessment) ? 'Done' : `${answered}/${view.questions.length}`} hint="Questions answered" onClick={() => navigate('/assessment')} />
          <StatCard icon="bookmark" tone="amber" label="Saved universities" value={<CountUp value={view.saved.length} />} hint="Your shortlist" onClick={() => navigate('/saved')} />
          <StatCard icon="target" tone="green" label="Skill readiness" value={view.gap ? <CountUp value={view.gap.readiness} suffix="%" /> : '—'} hint={view.top ? `for ${view.top.name}` : 'After recommendations'} onClick={() => navigate('/skills')} />
        </div>
        <div className="dash-grid two">
          <TopCareers view={view} onGo={navigate} />
          <MarksCard view={view} onGo={navigate} />
        </div>
        <div className="dash-grid three">
          <TopUniversities view={view} onGo={navigate} />
          {view.gap ? <SkillsCard view={view} onGo={navigate} /> : <StepsCard steps={view.steps} onGo={navigate} />}
          <Activity items={view.activity} empty="No activity yet. Start with your academic record." />
        </div>
        <div className="card">
          <h2>Quick actions</h2>
          <div className="tiles">
            {[['/academic', 'scan', 'Scan / edit DMC', 'light'], ['/careers', 'work', 'Recommendations', 'violet'], ['/compare', 'compare_arrows', 'Compare careers', 'teal'], ['/universities', 'account_balance', 'Find universities', 'amber'], ['/skills', 'target', 'Skill roadmap', 'green'], ['/mock', 'checklist', 'Practice test', 'light']].map(([to, icon, l, tone]) => (
              <button type="button" key={to} className="tile" onClick={() => navigate(to)}><Badge icon={icon} size={38} tone={tone} />{l}</button>
            ))}
          </div>
        </div>
        <p className="small muted center-text">Recommendations are guidance, not a final decision.</p>
      </>
    );
  }
  return <Screen title={`Welcome, ${first}`} back={false} hideHeader>{body}</Screen>;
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
            <div className="card" key={t}><Badge icon={i} size={40} /><h3>{t}</h3><p className="small muted">{d}</p></div>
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
        <Welcome eyebrow="Parent dashboard" title={`Welcome, ${first}`} text={`You are following ${activeChild?.full_name}'s career guidance.`} steps={view.steps} isParent onGo={navigate} />
        {kids.length > 1 && (
          <div className="tabs">{kids.map((k) => <button key={k.id} className={`tab${k.id === activeChild?.id ? ' active' : ''}`} onClick={() => setActiveChild(k.id)}>{k.full_name.split(' ')[0]}</button>)}</div>
        )}
        <div className="grid-4">
          <StatCard icon="calculator" label={`${child}'s percentage`} value={view.percent !== null ? <CountUp value={view.percent} suffix="%" /> : '—'} hint="Latest academic result" onClick={() => navigate('/academic')} />
          <StatCard icon="assignment" tone="violet" label="Assessment" value={isAssessmentComplete(view.assessment) ? 'Done' : 'Pending'} hint="Completed by the student" />
          <StatCard icon="wallet" tone="amber" label="Yearly budget" value={yearlyBudget(view.parent) ? formatPKR(yearlyBudget(view.parent)) : '—'} hint="From your questionnaire" onClick={() => navigate('/parent-questionnaire')} />
          <StatCard icon="target" tone="green" label="Skill readiness" value={view.gap ? <CountUp value={view.gap.readiness} suffix="%" /> : '—'} hint={view.top ? `for ${view.top.name}` : 'After recommendations'} onClick={() => navigate('/skills')} />
        </div>
        <div className="dash-grid two">
          <TopCareers view={view} onGo={navigate} />
          <MarksCard view={view} who={child} onGo={navigate} />
        </div>
        <div className="dash-grid three">
          <div className="card">
            <h2>Linked student</h2>
            <div className="child-card">
              <span className="avatar sm" style={{ width: 48, height: 48, fontSize: 17 }}>{(activeChild?.full_name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
              <div className="grow"><b>{activeChild?.full_name}</b><p className="small muted">Linked with their private code</p></div>
            </div>
            <StepsCard steps={view.steps} isParent onGo={navigate} />
          </div>
          <div className="card">
            <h2>Your preferences</h2>
            {isParentComplete(view.parent) ? (
              <>
                <div className="row-wrap">{view.parent.preferred_fields.map((f) => <Chip key={f} static>{FIELDS[f]}</Chip>)}</div>
                <div>
                  <div className="kv"><span className="muted">Preferred city</span><b>{view.parent.preferred_city || 'Any'}</b></div>
                  <div className="kv"><span className="muted">Hostel</span><b>{view.parent.hostel_needed === null ? '—' : view.parent.hostel_needed ? 'Needed' : 'Not needed'}</b></div>
                  <div className="kv"><span className="muted">Yearly budget</span><b>{yearlyBudget(view.parent) ? formatPKR(yearlyBudget(view.parent)) : '—'}</b></div>
                </div>
              </>
            ) : <InfoBox tone="warn">Your questionnaire is not filled yet. It takes about 2 minutes and makes the university advice fit your budget.</InfoBox>}
            <div><Button variant={isParentComplete(view.parent) ? 'secondary' : 'primary'} onClick={() => navigate('/parent-questionnaire')}>{isParentComplete(view.parent) ? 'Edit answers' : 'Fill the questionnaire'}</Button></div>
          </div>
          <Activity items={view.activity} empty={`${child} hasn’t started yet.`} />
        </div>
        <div className="dash-grid two">
          <TopUniversities view={view} onGo={navigate} />
          {view.gap ? <SkillsCard view={view} onGo={navigate} /> : <div className="card"><h2>Skill gap</h2><p className="muted">Appears once {child}'s recommendations are ready.</p></div>}
        </div>
      </>
    );
  }
  return <Screen title={`Welcome, ${first}`} back={false} hideHeader>{body}</Screen>;
}

export function Home() {
  const { profile } = useAuth();
  if (profile.role === 'admin') return <Navigate to="/admin" replace />;
  return profile.role === 'parent' ? <ParentDashboard /> : <StudentDashboard />;
}
