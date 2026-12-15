// Illustrations and small motion helpers. All artwork is inline SVG drawn for CareerPath:
// no external images, nothing to download, sharp on every screen and tiny in size.
import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- motion helpers
/** Fades/slides children in when they scroll into view (instantly with reduced motion). */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (reduced() || !('IntersectionObserver' in window)) { setShown(true); return undefined; }
    const el = ref.current;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { rootMargin: '0px 0px -40px 0px' });
    if (el) io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal${shown ? ' in' : ''} ${className}`} style={{ '--d': `${delay}ms` }} {...rest}>{children}</Tag>;
}

/** Counts up to a number once (keeps any suffix such as % ). */
export function CountUp({ value, suffix = '', duration = 900 }) {
  const n = Number(value);
  const [v, setV] = useState(reduced() || !Number.isFinite(n) ? n : 0);
  useEffect(() => {
    if (!Number.isFinite(n) || reduced()) { setV(n); return undefined; }
    let raf; const t0 = performance.now();
    const step = (t) => {
      const p = Math.max(0, Math.min(1, (t - t0) / duration));
      setV(n * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n, duration]);
  if (!Number.isFinite(n)) return <>{value}</>;
  const decimals = String(value).includes('.') ? 1 : 0;
  return <>{v.toFixed(decimals)}{suffix}</>;
}

/** Horizontal bar chart: [{ label, value (0-100), hint, tone }]. Bars grow in on mount. */
export function BarChart({ data, max = 100, unit = '%' }) {
  const [on, setOn] = useState(reduced());
  useEffect(() => { const t = setTimeout(() => setOn(true), 60); return () => clearTimeout(t); }, []);
  return (
    <div className="bars" role="list">
      {data.map((d) => (
        <div className="bar-row" role="listitem" key={d.label}>
          <span className="bar-label" title={d.label}>{d.label}</span>
          <span className="bar-track"><span className={`bar-fill ${d.tone || ''}`} style={{ width: on ? `${Math.max(2, (d.value / max) * 100)}%` : 0 }} /></span>
          <span className="bar-val">{Math.round(d.value)}{unit}</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- shared gradient defs
const Defs = ({ id }) => (
  <defs>
    <linearGradient id={`${id}-brand`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2453D6" /><stop offset="1" stopColor="#7C3AED" /></linearGradient>
    <linearGradient id={`${id}-teal`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#14B8A6" /><stop offset="1" stopColor="#2563EB" /></linearGradient>
    <linearGradient id={`${id}-warm`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F59E0B" /><stop offset="1" stopColor="#EF6C4D" /></linearGradient>
    <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#EEF2FF" /></linearGradient>
    <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1E2A78" floodOpacity=".16" /></filter>
  </defs>
);

/** Landing hero: a student's path from marks to career, with floating insight cards. */
export function HeroArt() {
  const id = 'hero';
  return (
    <svg className="hero-art" viewBox="0 0 560 480" role="img" aria-label="Illustration: a student following a path from marks to a career and university">
      <Defs id={id} />
      <circle cx="300" cy="250" r="200" fill="url(#hero-brand)" opacity=".08" />
      <circle cx="420" cy="120" r="70" fill="url(#hero-teal)" opacity=".12" />
      {/* path */}
      <path d="M60 420 C 160 400, 170 300, 260 300 S 380 240, 420 150" fill="none" stroke="url(#hero-brand)" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 14" />
      {[[60, 420], [260, 300], [420, 150]].map(([x, y], i) => (
        <g key={x}><circle cx={x} cy={y} r="16" fill="#fff" stroke={i === 2 ? '#7C3AED' : '#2453D6'} strokeWidth="5" /><circle cx={x} cy={y} r="6" fill={i === 2 ? '#7C3AED' : '#2453D6'} /></g>
      ))}
      {/* graduation cap at the goal */}
      <g transform="translate(392 70)">
        <path d="M28 0 L58 14 L28 28 L-2 14 Z" fill="#0F1E3D" />
        <path d="M12 20 v14 c0 6 32 6 32 0 v-14 l-16 8 z" fill="#1E3A8A" />
        <path d="M58 14 v18" stroke="#F59E0B" strokeWidth="3" /><circle cx="58" cy="34" r="4" fill="#F59E0B" />
      </g>
      {/* main card: match */}
      <g filter="url(#hero-shadow)">
        <rect x="70" y="70" width="250" height="160" rx="22" fill="url(#hero-glass)" />
      </g>
      <rect x="92" y="94" width="44" height="44" rx="12" fill="url(#hero-brand)" />
      <path d="M104 116 h20 M114 106 v20" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <rect x="148" y="98" width="120" height="12" rx="6" fill="#0F1E3D" opacity=".85" />
      <rect x="148" y="118" width="80" height="10" rx="5" fill="#7C3AED" opacity=".5" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="92" y={160 + i * 20} width="200" height="8" rx="4" fill="#E0E7FF" />
          <rect x="92" y={160 + i * 20} width={[170, 140, 120][i]} height="8" rx="4" fill={['url(#hero-brand)', 'url(#hero-teal)', 'url(#hero-warm)'][i]} />
        </g>
      ))}
      {/* university card */}
      <g filter="url(#hero-shadow)"><rect x="330" y="250" width="200" height="120" rx="20" fill="#fff" /></g>
      <path d="M352 292 l26 -14 l26 14 z" fill="#2453D6" />
      <rect x="356" y="294" width="44" height="22" fill="#DBEAFE" />
      {[360, 372, 384].map((x) => <rect key={x} x={x} y="296" width="6" height="18" fill="#2453D6" opacity=".7" />)}
      <rect x="418" y="280" width="90" height="10" rx="5" fill="#0F1E3D" opacity=".8" />
      <rect x="418" y="298" width="60" height="8" rx="4" fill="#94A3B8" />
      <rect x="352" y="334" width="72" height="20" rx="10" fill="#DCFCE7" /><text x="388" y="348" textAnchor="middle" fontSize="11" fontWeight="700" fill="#15803D" fontFamily="inherit">Eligible</text>
      {/* ring card */}
      <g filter="url(#hero-shadow)"><rect x="40" y="270" width="150" height="110" rx="20" fill="#fff" /></g>
      <circle cx="90" cy="325" r="28" fill="none" stroke="#E0E7FF" strokeWidth="9" />
      <circle cx="90" cy="325" r="28" fill="none" stroke="url(#hero-teal)" strokeWidth="9" strokeLinecap="round" strokeDasharray="176" strokeDashoffset="40" transform="rotate(-90 90 325)" />
      <text x="90" y="330" textAnchor="middle" fontSize="15" fontWeight="800" fill="#0F1E3D" fontFamily="inherit">78%</text>
      <rect x="130" y="312" width="44" height="8" rx="4" fill="#0F1E3D" opacity=".75" />
      <rect x="130" y="328" width="32" height="7" rx="3.5" fill="#94A3B8" />
      {/* sparkles */}
      {[[480, 220, 1], [330, 60, .7], [500, 410, .8]].map(([x, y, s]) => (
        <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3 Z" fill="#F59E0B" />
      ))}
    </svg>
  );
}

/** Dashboard welcome banner art: books, rising chart and a compass. */
export function WelcomeArt() {
  return (
    <svg className="welcome-art" viewBox="0 0 220 160" aria-hidden="true">
      <defs>
        <linearGradient id="wa-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5EEAD4" /><stop offset="1" stopColor="#818CF8" /></linearGradient>
      </defs>
      <rect x="20" y="104" width="96" height="14" rx="4" fill="#fff" opacity=".9" />
      <rect x="28" y="90" width="84" height="14" rx="4" fill="#A5B4FC" />
      <rect x="22" y="76" width="90" height="14" rx="4" fill="#5EEAD4" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={134 + i * 18} y={110 - [20, 38, 30, 58][i]} width="12" height={[20, 38, 30, 58][i]} rx="4" fill="url(#wa-a)" opacity={0.55 + i * 0.15} />)}
      <path d="M130 86 L150 70 L168 78 L196 46" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="196" cy="46" r="5" fill="#FBBF24" />
      <circle cx="58" cy="40" r="26" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
      <path d="M58 22 L64 40 L58 58 L52 40 Z" fill="#FBBF24" /><circle cx="58" cy="40" r="3" fill="#0F1E3D" />
      <path d="M20 130 H200" stroke="#fff" strokeOpacity=".3" strokeWidth="2" />
    </svg>
  );
}

// ---------------------------------------------------------------- career field covers
export const FIELD_STYLE = {
  tech: { from: '#2453D6', to: '#7C3AED', icon: 'layers', label: 'Technology' },
  engineering: { from: '#0F766E', to: '#2563EB', icon: 'settings', label: 'Engineering' },
  medical: { from: '#0E9F6E', to: '#14B8A6', icon: 'heart', label: 'Medical' },
  business: { from: '#7C3AED', to: '#DB2777', icon: 'trending', label: 'Business' },
};

/** Cover art for a career card: field gradient, pattern and the field icon. */
export function FieldCover({ field, title, height = 96, children }) {
  const s = FIELD_STYLE[field] || FIELD_STYLE.tech;
  return (
    <div className="field-cover" style={{ height, background: `linear-gradient(135deg, ${s.from}, ${s.to})` }} aria-hidden={title ? undefined : 'true'}>
      <svg className="field-pattern" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="170" cy="10" r="46" fill="#fff" opacity=".10" />
        <circle cx="190" cy="90" r="30" fill="#fff" opacity=".08" />
        <path d="M0 80 Q 50 60 100 78 T 200 70" stroke="#fff" strokeOpacity=".18" strokeWidth="2" fill="none" />
        {[20, 40, 60].map((x) => <circle key={x} cx={x} cy="20" r="2" fill="#fff" opacity=".35" />)}
      </svg>
      <span className="field-icon"><Icon name={s.icon} size={Math.round(height * 0.3)} /></span>
      {title && <span className="field-tag">{title}</span>}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- university monogram
const UNI_TONES = [['#2453D6', '#7C3AED'], ['#0F766E', '#2563EB'], ['#7C3AED', '#DB2777'], ['#0E7490', '#14B8A6'], ['#1E3A8A', '#2453D6'], ['#B45309', '#EF6C4D']];
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Initials badge used in place of a university logo (we do not ship logos we have not verified). */
export function UniMonogram({ name, short, size = 48 }) {
  const label = (short || name || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim();
  // "FAST-NUCES" -> FAST, "UET Peshawar" -> UET, otherwise initials of the full name
  const head = short ? short.split(/[-\s]/)[0].replace(/[^A-Za-z0-9]/g, '') : '';
  const initials = head && head.length <= 5 ? head : label.split(/\s+/).filter((w) => !/^(of|and|the|&)$/i.test(w)).map((w) => w[0]).join('').slice(0, 3);
  const [a, b] = UNI_TONES[hash(name) % UNI_TONES.length];
  return (
    <span className="uni-mono" style={{ width: size, height: size, fontSize: size * (initials.length > 3 ? 0.26 : 0.32), background: `linear-gradient(135deg, ${a}, ${b})` }} aria-hidden="true">
      {initials.toUpperCase()}
    </span>
  );
}
