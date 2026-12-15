// Public landing page
import { Link, useNavigate } from 'react-router-dom';
import { Button, Icon, Logo, Badge, Progress } from '../components/ui';

const FEATURES = [
  ['school', 'Academic analysis', 'Enter Matric and Intermediate marks subject by subject, or scan your DMC. Percentages are calculated for you.', 'light'],
  ['assignment', 'Career assessment', '13 short questions about interests, strengths, working style and ambitions. No right or wrong answers.', 'violet'],
  ['work', 'Explainable recommendations', 'Every match score is broken down into interest, marks, admission chance and parent input — no black box.', 'teal'],
  ['account_balance', 'University finder', 'Search 50+ Pakistani universities by name, abbreviation, city, degree, fee and merit.', 'amber'],
  ['target', 'Skill gap & roadmap', 'See which skills each career needs, free resources to learn them and track your progress.', 'green'],
  ['people', 'Parents included', 'Parents link securely, share budget and city preferences, and follow their child’s progress.', 'light'],
];

const STEPS = [
  ['Create your account', 'Sign up as a student. Parents can create their own account and link with a private code.'],
  ['Add marks & take the assessment', 'Enter your academic record and answer the career assessment in about 5 minutes.'],
  ['Get explained recommendations', 'See your best-fit careers, why they fit, and what to improve.'],
  ['Choose universities & build skills', 'Shortlist universities that match your merit and budget, and follow a skill roadmap.'],
];

export function Landing() {
  const navigate = useNavigate();
  return (
    <div className="public">
      <header className="pub-nav">
        <div className="pub-nav-inner">
          <Logo />
          <nav className="pub-links" aria-label="Sections">
            <a href="#features">Features</a><a href="#how">How it works</a><a href="#students">Students</a><a href="#parents">Parents</a>
          </nav>
          <div className="spacer" />
          <Button variant="ghost" onClick={() => navigate('/login')}>Log in</Button>
          <Button onClick={() => navigate('/register')} className="hide-xs">Get started</Button>
        </div>
      </header>

      <section className="hero">
        <div className="container hero-grid">
          <div className="stack-lg">
            <span className="eyebrow">Career guidance for FSc, ICS, I.Com & A-Level students</span>
            <h1>Find the career and university that <em>fit you</em> — with reasons you can understand.</h1>
            <p className="lead">CareerPath combines your marks, interests, skills and your family’s preferences into clear, explainable recommendations for careers and universities in Pakistan.</p>
            <div className="hero-cta">
              <Button size="lg" onClick={() => navigate('/register')}>Start as a student <Icon name="chevron_right" size={18} /></Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/register?role=parent')}>I’m a parent</Button>
            </div>
            <div className="trust">
              <span><Icon name="check_circle" size={16} />Free to use</span>
              <span><Icon name="shield" size={16} />Private & secure</span>
              <span><Icon name="idea" size={16} />Transparent scoring</span>
            </div>
          </div>
          <div className="preview" aria-hidden="true">
            <div className="card-head"><span className="label-caps">Your best field</span><span className="pill pill-ok">Eligible</span></div>
            <div className="row"><Badge icon="work" size={44} /><div className="grow"><div className="card-title">Software Engineering</div><div className="match">82% match · Highly Recommended</div></div></div>
            {[['Interest (assessment)', 90], ['Key-subject marks', 78], ['Admission chance', 84], ['Parent preference', 100]].map(([l, v]) => (
              <div className="factor" key={l}><span className="factor-name">{l}</span><Progress value={v} thin /><span className="factor-val">{v}</span></div>
            ))}
            <div className="infobox infobox-success"><Icon name="check_circle" size={18} /><span>12 of 15 universities accept your 81% aggregate.</span></div>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <div className="section-head"><span className="eyebrow">Features</span><h2>Everything you need to decide what comes after intermediate</h2><p className="muted">Built around the real Pakistani admission process: boards, groups, aggregates, entry tests and fees.</p></div>
          <div className="grid-3">
            {FEATURES.map(([icon, title, text, tone]) => (
              <div className="feature-card" key={title}><Badge icon={icon} tone={tone} size={44} /><h3>{title}</h3><p className="muted">{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt" id="how">
        <div className="container">
          <div className="section-head"><span className="eyebrow">How it works</span><h2>Four steps from marks to a plan</h2></div>
          <div className="grid-4">
            {STEPS.map(([t, d], i) => (
              <div className="how-step" key={t}><span className="how-num">{i + 1}</span><h3>{t}</h3><p className="muted">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid-2" style={{ gap: 24 }}>
          <div className="card pad-lg" id="students">
            <Badge icon="school" size={48} />
            <h2>For students</h2>
            <ul className="check-list">
              {['Know which careers suit your marks and interests — and why', 'See your real admission chances before applying', 'Compare careers side by side', 'Get a skill roadmap with free learning resources', 'Shortlist and save universities'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
            <Button onClick={() => navigate('/register')}>Create student account</Button>
          </div>
          <div className="card pad-lg" id="parents">
            <Badge icon="people" size={48} tone="teal" />
            <h2>For parents</h2>
            <ul className="check-list">
              {['Link to your child securely with their private code', 'Share preferred fields, budget, city and hostel needs', 'See recommendations that respect your budget', 'Follow your child’s progress and skill development', 'Simple language — no technical knowledge needed'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
            <Button variant="secondary" onClick={() => navigate('/register?role=parent')}>Create parent account</Button>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta-band">
            <h2>Ready to plan your future?</h2>
            <p>It takes about 10 minutes to get your first recommendations.</p>
            <div className="hero-cta">
              <Button size="lg" onClick={() => navigate('/register')}>Get started free</Button>
              <Button size="lg" variant="secondary" onClick={() => navigate('/login')}>Log in</Button>
            </div>
          </div>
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
