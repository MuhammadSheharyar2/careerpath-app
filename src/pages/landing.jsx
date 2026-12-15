// Public landing page — dark purple design (hero, feature strip, 3 steps, details, call to action).
// Every claim here is true for the app as it is: no invented user counts, ratings or demo videos.
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Icon, Logo, Progress } from '../components/ui';
import { HeroStudent, StudyStack, Reveal, FieldCover, UniMonogram } from '../components/art';

const NAV = [['#top', 'Home'], ['#features', 'Features'], ['#careers', 'Career Guidance'], ['#universities', 'Universities'], ['#about', 'About']];

const FEATURES = [
  ['brain', 'Career Assessment', 'Discover careers that match your interests and skills', '#careers'],
  ['file', 'Smart DMC Scanner', 'Upload your marksheet and check the marks it reads', '#how'],
  ['account_balance', 'University Finder', 'Explore universities that fit your merit and budget', '#universities'],
  ['chart', 'Skill Gap Analysis', 'Know what to learn next, with free resources', '#careers'],
  ['shield', 'Secure & Private', 'Your data is protected; only you and linked parents see it', '#about'],
];

const STEPS = [
  ['cloud_upload', 'Upload Your DMC', 'Scan or upload your marksheet, then check and confirm every mark'],
  ['chart', 'Get Insights', 'Answer the career assessment and see careers that fit — with reasons'],
  ['rocket', 'Plan Your Future', 'Shortlist universities and follow a skill roadmap'],
];

const CAREERS = [
  ['tech', 'Software Engineering', 86, 'Interest 90 · Marks 82 · Admission 84'],
  ['medical', 'Medicine (MBBS)', 71, 'Interest 70 · Marks 78 · Admission 62'],
  ['engineering', 'Electrical Engineering', 68, 'Interest 64 · Marks 80 · Admission 70'],
];

export function Landing() {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('#top');
  useEffect(() => {
    const on = () => {
      setScrolled(window.scrollY > 8);
      // highlight the section being read
      let cur = '#top';
      for (const [h] of NAV.slice(1)) { const el = document.querySelector(h); if (el && el.getBoundingClientRect().top < 140) cur = h; }
      setActive(cur);
    };
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const go = (hash) => {
    setMenu(false);
    document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="lp" id="top">
      <header className={`lp-nav${scrolled ? ' scrolled' : ''}`}>
        <div className="lp-wrap lp-nav-inner">
          <Logo />
          <nav className={`lp-links${menu ? ' open' : ''}`} aria-label="Sections">
            {NAV.map(([h, l]) => (
              <a key={h} href={h} className={active === h ? 'active' : ''} aria-current={active === h ? 'true' : undefined} onClick={(e) => { e.preventDefault(); go(h); }}>{l}</a>
            ))}
            <span className="lp-links-auth">
              <Button variant="secondary" onClick={() => navigate('/login')}><Icon name="person" size={18} />Login</Button>
              <Button onClick={() => navigate('/register')}>Get Started <Icon name="arrow_right" size={18} /></Button>
            </span>
          </nav>
          <div className="lp-nav-cta">
            <Button variant="secondary" onClick={() => navigate('/login')}><Icon name="person" size={18} />Login</Button>
            <Button onClick={() => navigate('/register')}>Get Started <Icon name="arrow_right" size={18} /></Button>
          </div>
          <button type="button" className="lp-burger" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <Icon name={menu ? 'close' : 'menu'} size={24} />
          </button>
        </div>
      </header>

      {/* ---------------- hero ---------------- */}
      <section className="lp-hero">
        <div className="lp-wrap lp-hero-grid">
          <div className="lp-hero-copy">
            <span className="lp-pill"><Icon name="star" size={16} color="#FBBF24" />Your Future. Our Guidance.</span>
            <h1>
              Discover Your Perfect <span className="lp-grad">Career Path<svg className="lp-swoosh" viewBox="0 0 300 20" aria-hidden="true"><path d="M4 16 C 80 4, 200 2, 296 8" fill="none" stroke="url(#sw)" strokeWidth="5" strokeLinecap="round" /><defs><linearGradient id="sw"><stop offset="0" stopColor="#8B2BE2" /><stop offset="1" stopColor="#D946EF" /></linearGradient></defs></svg></span> with CareerPath
            </h1>
            <p className="lp-lead">Career guidance built on your marks and interests, university recommendations that fit your merit and budget, and complete academic analysis — all in one place.</p>
            <div className="lp-cta-row">
              <Button size="lg" onClick={() => navigate('/register')}>Start Your Journey <Icon name="arrow_right" size={18} /></Button>
              <button type="button" className="lp-play" onClick={() => go('#how')}><span><Icon name="play" size={18} /></span>See How It Works</button>
            </div>
            <ul className="lp-trust">
              <li><Icon name="check_circle" size={16} />Free for students</li>
              <li><Icon name="people" size={16} />Parents can link</li>
              <li><Icon name="idea" size={16} />Every score explained</li>
            </ul>
          </div>
          <div className="lp-hero-art">
            <HeroStudent />
            <button type="button" className="lp-float f1" onClick={() => go('#careers')}><Icon name="chart" size={30} /><span>Know Your<br />Strengths</span></button>
            <button type="button" className="lp-float f2" onClick={() => go('#careers')}><Icon name="target" size={30} /><span>Get Career<br />Recommendations</span></button>
            <button type="button" className="lp-float f3" onClick={() => go('#universities')}><Icon name="account_balance" size={30} /><span>Find Your<br /><small>Ideal University</small></span></button>
          </div>
        </div>

        <div className="lp-wrap">
          <Reveal className="lp-strip" id="features">
            {FEATURES.map(([icon, title, text, href]) => (
              <a key={title} href={href} className="lp-strip-item" onClick={(e) => { e.preventDefault(); go(href); }}>
                <span className="lp-strip-ico"><Icon name={icon} size={30} /></span>
                <span><b>{title}</b><span>{text}</span></span>
              </a>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ---------------- 3 steps ---------------- */}
      <section className="lp-section" id="how">
        <div className="lp-wrap lp-how">
          <StudyStack />
          <Reveal className="lp-how-main">
            <div className="lp-kicker"><span>How It Works</span></div>
            <h2>Just 3 Simple Steps</h2>
            <ol className="lp-steps">
              {STEPS.map(([icon, t, d], i) => (
                <li key={t}>
                  <span className="lp-step-num">{i + 1}</span>
                  <span className="lp-step-ico"><Icon name={icon} size={34} strokeWidth={1.6} /></span>
                  <b>{t}</b>
                  <span>{d}</span>
                  {i < STEPS.length - 1 && <span className="lp-step-arrow"><Icon name="arrow_right" size={22} /></span>}
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal className="lp-ready" delay={120}>
            <b><span className="lp-bolt"><Icon name="bolt" size={18} /></span>Ready to Shape Your Future?</b>
            <p>Create your free account — your first recommendations take about 10 minutes.</p>
            <Button onClick={() => navigate('/register')}>Get Started Now <Icon name="arrow_right" size={18} /></Button>
          </Reveal>
        </div>
      </section>

      {/* ---------------- careers ---------------- */}
      <section className="lp-section" id="careers">
        <div className="lp-wrap split">
          <Reveal className="stack-lg">
            <span className="lp-eyebrow">Career Guidance</span>
            <h2 className="lp-h2">Ranked careers, each with its reasons</h2>
            <p className="muted">Your score for every career is a weighted mix of your interests (35), key-subject marks (20), admission chance (25), specialisation answers (10) and your parents’ preference (10). Open any career to see exactly how it was calculated and what to improve.</p>
            <ul className="check-list">
              {['Suitability and admission eligibility shown separately', 'Compare two or three careers side by side', 'Skill gap and a free learning roadmap for each career'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
            </ul>
            <div><Link to="/methodology" className="view-link">See the scoring method <Icon name="chevron_right" size={16} /></Link></div>
          </Reveal>
          <Reveal className="showcase" delay={120} aria-label="Example recommendations (illustration)">
            <span className="label-caps">Example — top careers</span>
            {CAREERS.map(([field, name, match, parts]) => (
              <div className="career-mini" key={name} style={{ cursor: 'default' }}>
                <FieldCover field={field} height={64} />
                <span className="grow stack-sm" style={{ gap: 4 }}><b>{name}</b><span className="small muted">{parts}</span><Progress value={match} thin /></span>
                <b className="match" style={{ fontSize: 18 }}>{match}%</b>
              </div>
            ))}
            <span className="small muted">Illustration — your results depend on your own marks and answers.</span>
          </Reveal>
        </div>
      </section>

      {/* ---------------- universities ---------------- */}
      <section className="lp-section" id="universities">
        <div className="lp-wrap split rev">
          <Reveal className="stack-lg">
            <span className="lp-eyebrow">University Finder</span>
            <h2 className="lp-h2">Search the way you talk — “FAST”, “NUST”, “GIKI”</h2>
            <p className="muted">Abbreviations and full names both work. Filter 40+ Pakistani universities by city, sector, degree, fee, merit and hostel. Recommended universities are scored on your degree, merit, family budget, city and hostel needs.</p>
            <ul className="check-list">
              {['A fit score you can open and read', 'Shortlist and compare universities', 'Fee and merit figures labelled when they are indicative'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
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

      {/* ---------------- about: students & parents ---------------- */}
      <section className="lp-section" id="about">
        <div className="lp-wrap">
          <Reveal className="lp-center-head"><span className="lp-eyebrow">About CareerPath</span><h2 className="lp-h2">Made for students — and the families who support them</h2><p className="muted">Built around the real Pakistani admission process: boards, groups, aggregates, entry tests and fees. Recommendations are guidance, not a final decision.</p></Reveal>
          <div className="grid-2" style={{ gap: 20 }}>
            <Reveal className="lp-card">
              <span className="lp-strip-ico"><Icon name="school" size={28} /></span>
              <h3>For students</h3>
              <ul className="check-list">
                {['Know which careers suit your marks and interests — and why', 'See your admission chances before applying', 'Scan your DMC instead of typing every mark', 'Get a skill roadmap with free learning resources'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
              </ul>
              <div><Button onClick={() => navigate('/register')}>Create student account</Button></div>
            </Reveal>
            <Reveal className="lp-card" delay={100}>
              <span className="lp-strip-ico"><Icon name="people" size={28} /></span>
              <h3>For parents</h3>
              <ul className="check-list">
                {['Link to your child securely with their private code', 'Share preferred fields, budget, city and hostel needs', 'See recommendations that respect your budget', 'Follow your child’s progress'].map((t) => <li key={t}><Icon name="check_circle" size={18} />{t}</li>)}
              </ul>
              <div><Button variant="secondary" onClick={() => navigate('/register?role=parent')}>Create parent account</Button></div>
            </Reveal>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="lp-wrap footer-inner">
          <Logo />
          <span>Recommendations are guidance, not a final decision. University fees and merit are indicative — always check official websites.</span>
          <span><Link to="/methodology">How scoring works</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link></span>
        </div>
      </footer>
    </div>
  );
}
