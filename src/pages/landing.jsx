// Public landing page
import { Link, useNavigate } from 'react-router-dom';
import { Button, Icon, Logo, Badge, Progress } from '../components/ui';
import { HeroArt, Reveal, FieldCover, UniMonogram } from '../components/art';

const FEATURES = [
  ['scan', 'Smart DMC scanner', 'Photograph your marks certificate. The scanner straightens and cleans the photo, reads the table and flags anything uncertain for you to check.', 'light'],
  ['assignment', 'Career assessment', '13 short questions about interests, strengths, working style and ambitions. No right or wrong answers.', 'violet'],
  ['work', 'Explainable recommendations', 'Every match score is broken down into interest, marks, admission chance and parent input — no black box.', 'teal'],
  ['account_balance', 'University finder', 'Search 50+ Pakistani universities by name, abbreviation, city, degree, fee and merit.', 'amber'],
  ['target', 'Skill gap & roadmap', 'See which skills each career needs, free resources to learn them and track your progress.', 'green'],
  ['people', 'Parents included', 'Parents link securely, share budget and city preferences, and follow their child’s progress.', 'light'],
];

const STEPS = [
  ['person', 'Create your account', 'Sign up as a student. Parents create their own account and link with a private code.'],
  ['scan', 'Add marks & take the assessment', 'Scan your DMC or type your marks, then answer the 5-minute career assessment.'],
  ['sparkles', 'Get explained recommendations', 'See your best-fit careers, why they fit, and what to improve.'],
  ['route', 'Choose universities & build skills', 'Shortlist universities that match your merit and budget, and follow a skill roadmap.'],
];

const CAREERS = [
  ['tech', 'Software Engineering', 86, 'Interest 90 · Marks 82 · Admission 84'],
  ['medical', 'Medicine (MBBS)', 71, 'Interest 70 · Marks 78 · Admission 62'],
  ['engineering', 'Electrical Engineering', 68, 'Interest 64 · Marks 80 · Admission 70'],
];

export function Landing() {
  const navigate = useNavigate();
  return (
    <div className="public">
      <header className="pub-nav">
        <div className="pub-nav-inner">
          <Logo />
          <nav className="pub-links" aria-label="Sections">
            <a href="#features">Features</a><a href="#how">How it works</a><a href="#careers">Careers</a><a href="#universities">Universities</a><a href="#parents">Parents</a>
          </nav>
          <div className="spacer" />
          <Button variant="ghost" onClick={() => navigate('/login')}>Log in</Button>
          <Button onClick={() => navigate('/register')} className="hide-xs">Get started</Button>
        </div>
      </header>

      <section className="hero">
        <div className="container hero-grid">
          <div className="stack-lg">
            <span className="hero-pill"><b>New</b>Scan your DMC — every mark checked before it is used</span>
            <h1>Find the career and university that <em>fit you</em> — with reasons you can understand.</h1>
            <p className="lead">CareerPath combines your marks, interests, skills and your family’s preferences into clear, explainable recommendations for careers and universities in Pakistan.</p>
            <div className="hero-cta">
              <Button size="lg" onClick={() => navigate('/register')}>Start as a student <Icon name="chevron_right" size={18} /></Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/register?role=parent')}><Icon name="people" size={18} />I’m a parent</Button>
            </div>
            <div className="trust">
              <span><Icon name="check_circle" size={16} />Free to use</span>
              <span><Icon name="shield" size={16} />Private & secure</span>
              <span><Icon name="idea" size={16} />Transparent scoring</span>
            </div>
          </div>
          <HeroArt />
        </div>
        <div className="container" style={{ marginTop: 36 }}>
          <Reveal className="stats-band">
            <div><b>9</b><span>career paths explained</span></div>
            <div><b>50+</b><span>universities to search</span></div>
            <div><b>13</b><span>assessment questions</span></div>
            <div><b>100%</b><span>of scores explained</span></div>
          </Reveal>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <Reveal className="section-head"><span className="eyebrow">Features</span><h2>Everything you need to decide what comes after intermediate</h2><p className="muted">Built around the real Pakistani admission process: boards, groups, aggregates, entry tests and fees.</p></Reveal>
          <div className="grid-3">
            {FEATURES.map(([icon, title, text, tone], i) => (
              <Reveal className="feature-card" key={title} delay={i * 70}><Badge icon={icon} tone={tone} size={46} /><h3>{title}</h3><p className="muted">{text}</p></Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt" id="how">
        <div className="container">
          <Reveal className="section-head"><span className="eyebrow">How it works</span><h2>Four steps from marks to a plan</h2><p className="muted">About 10 minutes to your first recommendations.</p></Reveal>
          <div className="grid-4">
            {STEPS.map(([icon, t, d], i) => (
              <Reveal className="how-step" key={t} delay={i * 90}>
                <div className="row between"><span className="how-num">{i + 1}</span><Icon name={icon} size={22} color="var(--violet)" /></div>
                <h3>{t}</h3><p className="muted">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="careers">
        <div className="container split">
          <Reveal className="stack-lg">
            <span className="eyebrow">Career recommendations</span>
            <h2 style={{ fontSize: 30, fontWeight: 800 }}>Ranked careers, each with its reasons</h2>
            <p className="muted">Your score for every career is a weighted mix of your interests (35), key-subject marks (20), admission chance (25), specialisation answers (10) and your parents’ preference (10). Open any career to see exactly how it was calculated and what to improve.</p>
            <ul className="check-list">
              {['Suitability and admission eligibility shown separately', 'Compare two or three careers side by side', 'Skills, subjects and future opportunities for each career'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
            <div><Link to="/methodology" className="view-link">See the scoring method <Icon name="chevron_right" size={16} /></Link></div>
          </Reveal>
          <Reveal className="showcase" delay={120} aria-label="Example recommendations (illustration)">
            <span className="label-caps">Example — your top careers</span>
            {CAREERS.map(([field, name, match, parts]) => (
              <div className="career-mini" key={name} style={{ cursor: 'default' }}>
                <FieldCover field={field} height={64} />
                <span className="grow stack-sm" style={{ gap: 4 }}><b>{name}</b><span className="small muted">{parts}</span><Progress value={match} thin /></span>
                <b className="match" style={{ fontSize: 18 }}>{match}%</b>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="section alt" id="universities">
        <div className="container split rev">
          <Reveal className="stack-lg">
            <span className="eyebrow">University discovery</span>
            <h2 style={{ fontSize: 30, fontWeight: 800 }}>Search the way you talk — “FAST”, “NUST”, “GIKI”</h2>
            <p className="muted">Abbreviations and full names both work. Filter by city, public or private, degree, fee, merit and hostel. Recommended universities are scored on your degree, merit, family budget, city and hostel needs.</p>
            <ul className="check-list">
              {['Fit score you can open and read', 'Shortlist and compare universities', 'Fee and merit figures clearly labelled when they are indicative'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
          </Reveal>
          <Reveal className="showcase" delay={120} aria-label="Example university search (illustration)">
            <div className="field-box" style={{ minHeight: 44 }}><Icon name="search" size={18} /><span className="muted" style={{ padding: '10px 0' }}>fast nuces</span></div>
            <div className="row-wrap">{['Lahore', 'Public', 'BS Computer Science', 'Hostel'].map((c) => <span key={c} className="chip static">{c}</span>)}</div>
            {[['National University of Computer and Emerging Sciences', 'FAST-NUCES', 'Islamabad · Private', 88], ['National University of Sciences and Technology', 'NUST', 'Islamabad · Public', 81], ['COMSATS University Islamabad', 'CUI', 'Islamabad · Public', 76]].map(([n, s, meta, fit]) => (
              <div className="uni-row" key={s} style={{ cursor: 'default' }}>
                <UniMonogram name={n} short={s} size={42} />
                <span className="grow stack-sm" style={{ gap: 0 }}><b>{s}</b><span className="small muted">{meta}</span></span>
                <span className="fit-score"><b>{fit}</b>/100 fit</span>
              </div>
            ))}
            <span className="small muted">Illustration — real results depend on your profile.</span>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container grid-2" style={{ gap: 24 }}>
          <Reveal className="card pad-lg" id="students">
            <Badge icon="school" size={48} />
            <h2>For students</h2>
            <ul className="check-list">
              {['Know which careers suit your marks and interests — and why', 'See your real admission chances before applying', 'Compare careers side by side', 'Get a skill roadmap with free learning resources', 'Shortlist and save universities'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
            <div><Button onClick={() => navigate('/register')}>Create student account</Button></div>
          </Reveal>
          <Reveal className="card pad-lg" id="parents" delay={100}>
            <Badge icon="people" size={48} tone="teal" />
            <h2>For parents</h2>
            <ul className="check-list">
              {['Link to your child securely with their private code', 'Share preferred fields, budget, city and hostel needs', 'See recommendations that respect your budget', 'Follow your child’s progress and skill development', 'Simple language — no technical knowledge needed'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
            <div><Button variant="secondary" onClick={() => navigate('/register?role=parent')}>Create parent account</Button></div>
          </Reveal>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal className="cta-band">
            <h2>Ready to plan your future?</h2>
            <p>It takes about 10 minutes to get your first recommendations.</p>
            <div className="hero-cta">
              <Button size="lg" onClick={() => navigate('/register')}>Get started free</Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/login')}>Log in</Button>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="footer">
        <div className="container footer-inner">
          <Logo />
          <span>Recommendations are guidance, not a final decision. University fees and merit are indicative — always check official websites.</span>
          <span><Link to="/methodology">How scoring works</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link></span>
        </div>
      </footer>
    </div>
  );
}
