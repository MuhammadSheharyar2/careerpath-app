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

// ---------------------------------------------------------------- landing hero: student
/**
 * A student holding books in front of a glowing purple shape, with a paper plane on a dashed path.
 * Flat vector art drawn for CareerPath (no photos of real people).
 */
export function HeroStudent() {
  return (
    <svg className="hero-student" viewBox="0 0 520 560" role="img" aria-label="Illustration: a smiling student holding books">
      <defs>
        <linearGradient id="hs-blob" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8B2BE2" /><stop offset=".55" stopColor="#A855F7" /><stop offset="1" stopColor="#D946EF" /></linearGradient>
        <radialGradient id="hs-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#A855F7" stopOpacity=".55" /><stop offset="1" stopColor="#A855F7" stopOpacity="0" /></radialGradient>
        <linearGradient id="hs-hoodie" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A2236" /><stop offset="1" stopColor="#141019" /></linearGradient>
        <linearGradient id="hs-book" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E7C9A9" /><stop offset="1" stopColor="#B98B63" /></linearGradient>
        <linearGradient id="hs-skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E8B48E" /><stop offset="1" stopColor="#D49A73" /></linearGradient>
      </defs>
      <circle cx="270" cy="290" r="250" fill="url(#hs-glow)" />
      <path className="hs-blob" d="M120 300 C 90 170, 210 80, 330 110 C 450 140, 500 260, 460 380 C 425 480, 300 520, 210 480 C 140 450, 140 390, 120 300 Z" fill="url(#hs-blob)" opacity=".9" />
      <circle cx="270" cy="300" r="190" fill="none" stroke="#D946EF" strokeOpacity=".35" strokeWidth="2" strokeDasharray="4 10" />
      {/* paper plane on a dashed path */}
      <path d="M360 120 C 400 90, 430 70, 470 40" fill="none" stroke="#C4B5FD" strokeOpacity=".7" strokeWidth="2.5" strokeDasharray="6 8" strokeLinecap="round" />
      <g className="hs-plane" transform="translate(468 22) rotate(-18)">
        <path d="M0 18 L44 0 L30 40 L20 26 Z" fill="none" stroke="#E9D5FF" strokeWidth="3" strokeLinejoin="round" />
        <path d="M20 26 L44 0" stroke="#E9D5FF" strokeWidth="3" />
      </g>
      {/* hair (back) */}
      <path d="M200 232 C 192 166, 232 140, 278 140 C 326 140, 360 172, 354 236 C 350 284, 364 322, 346 356 C 320 368, 230 368, 206 356 C 188 322, 204 284, 200 232 Z" fill="#1B1210" />
      {/* hoodie body */}
      <path d="M150 560 C 150 430, 180 350, 275 335 C 370 350, 400 430, 400 560 Z" fill="url(#hs-hoodie)" />
      <path d="M228 342 C 240 380, 310 380, 322 342" fill="none" stroke="#3A3046" strokeWidth="10" strokeLinecap="round" />
      <path d="M262 372 v40 M290 372 v40" stroke="#C9B8DA" strokeWidth="3" strokeLinecap="round" />
      {/* neck + face */}
      <path d="M252 300 h46 v40 c0 14 -46 14 -46 0 z" fill="#D49A73" />
      <ellipse cx="275" cy="235" rx="64" ry="78" fill="url(#hs-skin)" />
      {/* hair (front) */}
      <path d="M210 230 C 205 160, 250 140, 290 150 C 330 160, 345 190, 342 228 C 330 190, 300 175, 268 176 C 240 178, 220 196, 210 230 Z" fill="#241815" />
      <path d="M210 228 C 196 270, 200 320, 188 350 C 206 330, 214 290, 216 250 Z" fill="#241815" />
      {/* face details */}
      <path d="M240 222 q 10 -7 20 0 M290 222 q 10 -7 20 0" stroke="#3B2418" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <ellipse cx="250" cy="238" rx="4.5" ry="5.5" fill="#2A1A12" /><ellipse cx="300" cy="238" rx="4.5" ry="5.5" fill="#2A1A12" />
      <path d="M273 246 q -5 16 4 18" stroke="#B9805B" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M252 276 q 23 18 46 0" stroke="#8E3B3B" strokeWidth="4" fill="#FFF5F0" strokeLinecap="round" />
      <circle cx="236" cy="262" r="9" fill="#F0857A" opacity=".25" /><circle cx="314" cy="262" r="9" fill="#F0857A" opacity=".25" />
      {/* books held against the chest */}
      <g transform="rotate(-8 300 440)">
        <rect x="250" y="388" width="130" height="150" rx="8" fill="url(#hs-book)" />
        <rect x="258" y="396" width="114" height="134" rx="5" fill="none" stroke="#FFF7EE" strokeOpacity=".35" strokeWidth="2" />
        <rect x="372" y="392" width="10" height="144" rx="3" fill="#8C6239" />
        <rect x="244" y="532" width="142" height="14" rx="4" fill="#5B21B6" />
      </g>
      {/* arms around the books */}
      <path d="M190 430 C 200 480, 250 500, 300 480" stroke="url(#hs-hoodie)" strokeWidth="38" fill="none" strokeLinecap="round" />
      <ellipse cx="306" cy="478" rx="20" ry="15" fill="#D49A73" />
      <path d="M392 440 C 396 470, 380 486, 360 490" stroke="#1E1828" strokeWidth="34" fill="none" strokeLinecap="round" />
      <ellipse cx="352" cy="490" rx="17" ry="13" fill="#D49A73" />
    </svg>
  );
}

/** Stack of books with a graduation cap and a rolled certificate (How it works section). */
export function StudyStack() {
  return (
    <svg className="study-stack" viewBox="0 0 300 240" aria-hidden="true">
      <defs>
        <linearGradient id="ss-p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5B21B6" /><stop offset="1" stopColor="#8B2BE2" /></linearGradient>
        <linearGradient id="ss-b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6B3B23" /><stop offset="1" stopColor="#9A5B37" /></linearGradient>
        <radialGradient id="ss-g" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#8B2BE2" stopOpacity=".35" /><stop offset="1" stopColor="#8B2BE2" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="150" cy="200" rx="150" ry="40" fill="url(#ss-g)" />
      <rect x="40" y="168" width="190" height="30" rx="6" fill="url(#ss-b)" /><rect x="44" y="172" width="182" height="6" rx="3" fill="#F3E8D8" opacity=".8" />
      <rect x="54" y="140" width="176" height="30" rx="6" fill="url(#ss-p)" /><rect x="58" y="144" width="168" height="6" rx="3" fill="#F3E8D8" opacity=".75" />
      <rect x="46" y="114" width="170" height="28" rx="6" fill="url(#ss-b)" /><rect x="50" y="118" width="162" height="5" rx="2.5" fill="#F3E8D8" opacity=".8" />
      {/* cap */}
      <path d="M130 56 L206 84 L130 112 L54 84 Z" fill="#1A1622" stroke="#2E2740" strokeWidth="2" />
      <path d="M92 98 v18 c0 14 76 14 76 0 v-18 l-38 14 z" fill="#120F18" />
      <path d="M206 84 v34" stroke="#F5B942" strokeWidth="3" /><path d="M200 118 h12 l-2 22 h-8 z" fill="#F5B942" />
      {/* certificate */}
      <g transform="translate(206 172) rotate(-10)">
        <rect x="0" y="0" width="86" height="26" rx="13" fill="#F3E8D8" /><ellipse cx="86" cy="13" rx="8" ry="13" fill="#E2D3BE" />
        <path d="M34 0 v26 M42 0 v26" stroke="#A855F7" strokeWidth="5" />
        <path d="M38 26 l-8 18 M38 26 l8 18" stroke="#A855F7" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Dashboard welcome banner art: books, rising chart and a compass. */
export function WelcomeArt() {
  return (
    <svg className="welcome-art" viewBox="0 0 220 160" aria-hidden="true">
      <defs>
        <linearGradient id="wa-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#D946EF" /><stop offset="1" stopColor="#A855F7" /></linearGradient>
      </defs>
      <rect x="20" y="104" width="96" height="14" rx="4" fill="#F3E8FF" opacity=".9" />
      <rect x="28" y="90" width="84" height="14" rx="4" fill="#C084FC" />
      <rect x="22" y="76" width="90" height="14" rx="4" fill="#E879F9" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={134 + i * 18} y={110 - [20, 38, 30, 58][i]} width="12" height={[20, 38, 30, 58][i]} rx="4" fill="url(#wa-a)" opacity={0.55 + i * 0.15} />)}
      <path d="M130 86 L150 70 L168 78 L196 46" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="196" cy="46" r="5" fill="#FBBF24" />
      <circle cx="58" cy="40" r="26" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
      <path d="M58 22 L64 40 L58 58 L52 40 Z" fill="#FBBF24" /><circle cx="58" cy="40" r="3" fill="#15131B" />
      <path d="M20 130 H200" stroke="#fff" strokeOpacity=".3" strokeWidth="2" />
    </svg>
  );
}

// ---------------------------------------------------------------- career field covers
export const FIELD_STYLE = {
  tech: { from: '#6D28D9', to: '#A855F7', icon: 'layers', label: 'Technology' },
  engineering: { from: '#4C1D95', to: '#8B2BE2', icon: 'settings', label: 'Engineering' },
  medical: { from: '#9D174D', to: '#EC4899', icon: 'heart', label: 'Medical' },
  business: { from: '#A21CAF', to: '#F97316', icon: 'trending', label: 'Business' },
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
const UNI_TONES = [['#6D28D9', '#A855F7'], ['#8B2BE2', '#D946EF'], ['#4C1D95', '#8B2BE2'], ['#A21CAF', '#E879F9'], ['#7E22CE', '#C084FC'], ['#9D174D', '#EC4899']];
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

/**
 * Campus photo for a university card. Only a photo stored for that exact university (image_url) is shown;
 * if there is none or it fails to load, a clean monogram placeholder is shown instead — never another university's photo.
 */
const isLogo = (url) => /-logo\.(png|jpe?g|webp|svg)$/i.test(url || '');

export function CampusPhoto({ u, height = 150, credit = true, className = '' }) {
  // a university logo (file named *-logo.*) is shown small inside the placeholder, never stretched as a photo
  const [logoOk, setLogoOk] = useState(true);
  if (isLogo(u?.image_url)) {
    return (
      <div className={`campus ${className}`} style={{ height }}>
        <div className="campus-ph">
          {logoOk ? <img className="campus-logo" src={u.image_url} alt={`${u.name} logo`} loading="lazy" decoding="async" onError={() => setLogoOk(false)} />
            : <span className="campus-ph-icon"><Icon name="account_balance" size={30} /></span>}
          <span>Campus photo not available</span>
        </div>
      </div>
    );
  }
  return <CampusImage u={u} height={height} credit={credit} className={className} />;
}

function CampusImage({ u, height, credit, className }) {
  const [ok, setOk] = useState(Boolean(u?.image_url));
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setOk(Boolean(u?.image_url)); setLoaded(false); }, [u?.image_url]);
  // Wikimedia thumbnails come in fixed widths: use the 500 px one on cards
  const small = u?.image_url?.includes('/960px-') ? u.image_url.replace('/960px-', '/500px-') : null;
  return (
    <div className={`campus${ok && !loaded ? ' is-loading' : ''} ${className}`} style={{ height }}>
      {ok ? (
        <img
          src={height < 200 && small ? small : u.image_url}
          srcSet={small ? `${small} 500w, ${u.image_url} 960w` : undefined}
          sizes={height < 200 ? '(max-width: 600px) 100vw, 420px' : '(max-width: 900px) 100vw, 900px'}
          alt={`${u.name} campus`} loading="lazy" decoding="async" referrerPolicy="no-referrer"
          className={loaded ? 'is-loaded' : ''} onLoad={() => setLoaded(true)} onError={() => setOk(false)}
        />
      ) : (
        <div className="campus-ph" aria-label={`${u?.name || 'University'} — no photo available`}>
          <span className="campus-ph-icon"><Icon name="account_balance" size={30} /></span>
          <span>Campus photo not available</span>
        </div>
      )}
      {ok && credit && u.image_credit && <span className="campus-credit">{u.image_credit}</span>}
    </div>
  );
}

/** Small square campus photo for lists (falls back to the monogram). */
export function UniThumb({ u, size = 44 }) {
  const [ok, setOk] = useState(Boolean(u?.image_url));
  useEffect(() => { setOk(Boolean(u?.image_url)); }, [u?.image_url]);
  if (!ok) return <UniMonogram name={u?.name} short={u?.short_name} size={size} />;
  if (isLogo(u.image_url)) return <img className="uni-thumb is-logo" src={u.image_url} alt={`${u.name} logo`} width={size} height={size} loading="lazy" decoding="async" onError={() => setOk(false)} />;
  const small = u.image_url.includes('/960px-') ? u.image_url.replace('/960px-', '/330px-') : u.image_url;
  return <img className="uni-thumb" src={small} alt={`${u.name} campus`} width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setOk(false)} />;
}
