// CareerPath UI kit: app shell, navigation, form controls, feedback (toast + confirm dialog) and states.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  GraduationCap, LayoutDashboard, Compass, Building2, UserRound, Settings, Search, ArrowLeft, ClipboardList, Briefcase,
  Users, Eye, EyeOff, SlidersHorizontal, CircleAlert, Inbox, GitCompareArrows, CircleCheck, MapPin, ChevronRight, LogOut,
  Bookmark, BookmarkCheck, Plus, Pencil, Trash2, Link2, CircleHelp, ExternalLink, Menu, X, TrendingUp, Lightbulb, Target,
  ListChecks, Sparkles, ShieldCheck, Info, TriangleAlert, Upload, Camera, FileText, Award, BookOpen, Route, BarChart3,
  RefreshCw, Copy, Check, Clock, Wallet, Star, Heart, Calculator, Activity, KeyRound, Mail, Lock, Layers, Scale, ChevronDown,
  ScanLine, ImageIcon, ArrowRight, Play, Brain, Rocket, CloudUpload, Zap,
} from 'lucide-react';
import { useAuth } from '../lib/auth';

// Icon names used across the app (kept from v2 so older code still works)
const ICONS = {
  home: LayoutDashboard, dashboard: LayoutDashboard, person: UserRound, settings: Settings, search: Search, arrow_back: ArrowLeft,
  school: GraduationCap, assignment: ClipboardList, work: Briefcase, account_balance: Building2, people: Users, visibility: Eye,
  visibility_off: EyeOff, filter_list: SlidersHorizontal, error: CircleAlert, inbox: Inbox, compare_arrows: GitCompareArrows,
  check_circle: CircleCheck, location_on: MapPin, chevron_right: ChevronRight, chevron_down: ChevronDown, logout: LogOut,
  bookmark: BookmarkCheck, bookmark_border: Bookmark, add: Plus, edit: Pencil, delete: Trash2, link: Link2, help: CircleHelp,
  open_in_new: ExternalLink, menu: Menu, close: X, trending: TrendingUp, idea: Lightbulb, target: Target, checklist: ListChecks,
  sparkles: Sparkles, shield: ShieldCheck, info: Info, warning: TriangleAlert, upload: Upload, camera: Camera, file: FileText,
  award: Award, book: BookOpen, route: Route, chart: BarChart3, refresh: RefreshCw, copy: Copy, check: Check, clock: Clock,
  wallet: Wallet, star: Star, heart: Heart, calculator: Calculator, activity: Activity, key: KeyRound, mail: Mail, lock: Lock,
  layers: Layers, scale: Scale, compass: Compass, scan: ScanLine, image: ImageIcon, description: FileText,
  arrow_right: ArrowRight, play: Play, brain: Brain, rocket: Rocket, cloud_upload: CloudUpload, bolt: Zap,
};

export function Icon({ name, size = 20, color = 'currentColor', style, strokeWidth = 2 }) {
  const C = ICONS[name] || CircleHelp;
  return <C size={size} color={color} strokeWidth={strokeWidth} style={{ flex: 'none', ...style }} aria-hidden="true" />;
}

export function Logo({ to = '/', size = 34 }) {
  const navigate = useNavigate();
  return (
    <a href={to} className="brand" onClick={(e) => { e.preventDefault(); navigate(to); }}>
      <span className="brand-mark" style={{ width: size, height: size }}><Icon name="school" size={Math.round(size * 0.6)} /></span>
      CareerPath
    </a>
  );
}

export function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// ---------------------------------------------------------------- navigation
const NAV = {
  student: [
    ['Overview', [['/home', 'Dashboard', 'home'], ['/profile', 'My profile', 'person']]],
    ['My information', [['/academic', 'Academic records', 'school'], ['/assessment', 'Career assessment', 'assignment'], ['/parent-questionnaire', 'Parent input', 'people'], ['/cv', 'CV & skills', 'file']]],
    ['Guidance', [['/careers', 'Recommendations', 'work'], ['/compare', 'Compare careers', 'compare_arrows'], ['/skills', 'Skill gap & progress', 'target'], ['/universities', 'Universities', 'account_balance'], ['/saved', 'Saved universities', 'bookmark']]],
    ['Practice', [['/tests', 'Test results', 'award'], ['/mock', 'Mock tests', 'checklist']]],
  ],
  parent: [
    ['Overview', [['/home', 'Dashboard', 'home'], ['/profile', 'Family & profile', 'people']]],
    ['Your child', [['/parent-questionnaire', 'Parent questionnaire', 'assignment'], ['/academic', 'Academic records', 'school'], ['/careers', 'Recommendations', 'work'], ['/compare', 'Compare careers', 'compare_arrows'], ['/skills', 'Skill progress', 'target'], ['/universities', 'Universities', 'account_balance']]],
  ],
  admin: [
    ['Administration', [['/admin', 'Overview', 'chart'], ['/admin/users', 'Users', 'people'], ['/admin/universities', 'Universities', 'account_balance'], ['/admin/careers', 'Careers', 'work'], ['/admin/assessment', 'Assessment', 'assignment']]],
    ['Account', [['/profile', 'My profile', 'person']]],
  ],
};
const BOTTOM = {
  student: [['/home', 'Home', 'home'], ['/careers', 'Careers', 'work'], ['/skills', 'Skills', 'target'], ['/universities', 'Unis', 'account_balance'], ['/profile', 'Profile', 'person']],
  parent: [['/home', 'Home', 'home'], ['/parent-questionnaire', 'Questions', 'assignment'], ['/careers', 'Careers', 'work'], ['/universities', 'Unis', 'account_balance'], ['/profile', 'Family', 'people']],
  admin: [['/admin', 'Overview', 'chart'], ['/admin/users', 'Users', 'people'], ['/admin/universities', 'Unis', 'account_balance'], ['/admin/careers', 'Careers', 'work'], ['/profile', 'Profile', 'person']],
};

function SideNav({ onNavigate }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const groups = NAV[profile?.role] || NAV.student;
  return (
    <>
      <div style={{ padding: '0 8px 8px' }}><Logo to={profile?.role === 'admin' ? '/admin' : '/home'} /></div>
      <nav aria-label="Main">
        {groups.map(([section, links]) => (
          <div key={section}>
            <div className="side-section">{section}</div>
            {links.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end={to === '/admin'} onClick={onNavigate} className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}>
                <Icon name={icon} size={18} />{label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="side-user">
        <div className="avatar sm">{initials(profile?.full_name)}</div>
        <div className="grow">
          <div style={{ fontWeight: 700, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{profile?.full_name}</div>
          <div className="small muted" style={{ textTransform: 'capitalize' }}>{profile?.role}</div>
        </div>
        <button className="icon-btn" aria-label="Settings" onClick={() => { onNavigate?.(); navigate('/settings'); }}><Icon name="settings" size={18} /></button>
        <button className="icon-btn" aria-label="Log out" onClick={async () => { await signOut(); navigate('/', { replace: true }); }}><Icon name="logout" size={18} /></button>
      </div>
    </>
  );
}

export function BottomNav() {
  const { profile } = useAuth();
  const items = BOTTOM[profile?.role] || BOTTOM.student;
  return (
    <nav className="bottomnav" aria-label="Quick">
      {items.map(([to, label, icon]) => (
        <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
          <Icon name={icon} size={20} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function Drawer({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="overlay" style={{ placeItems: 'stretch start', padding: 0 }} onClick={onClose}>
      <aside className="sidebar" style={{ display: 'flex', flexDirection: 'column', width: 280, height: '100%', background: '#fff', padding: 'calc(16px + var(--safe-top)) 12px var(--safe-bottom)' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}><SideNav onNavigate={onClose} /></div>
      </aside>
    </div>
  );
}

/**
 * Full page inside the signed-in app shell.
 * title / subtitle / eyebrow / actions build the page header; back shows a back button on mobile.
 */
export function Screen({ title, subtitle, eyebrow, actions, back = true, narrow = false, center = false, hideHeader = false, children }) {
  const navigate = useNavigate();
  const { session, profile } = useAuth();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const signedIn = Boolean(session && profile?.onboarded);
  const isRoot = ['/home', '/admin', '/careers', '/universities', '/skills', '/profile', '/parent-questionnaire', '/admin/users', '/admin/universities', '/admin/careers'].includes(pathname);
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/home'));
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="shell">
      {signedIn && <aside className="sidebar"><SideNav /></aside>}
      <div className="main">
        <header className="topbar">
          {signedIn && <button className="icon-btn menu-only" aria-label="Open menu" onClick={() => setDrawer(true)}><Icon name="menu" /></button>}
          {back && !isRoot && <button className="icon-btn" aria-label="Back" onClick={goBack}><Icon name="arrow_back" /></button>}
          {!signedIn && <Logo />}
          <span className="topbar-title">{signedIn ? title : ''}</span>
          {signedIn && <button className="icon-btn menu-only" aria-label="Profile" onClick={() => navigate('/profile')}><div className="avatar sm" style={{ width: 30, height: 30, fontSize: 12 }}>{initials(profile?.full_name)}</div></button>}
        </header>
        <main className={`page${narrow ? ' narrow' : ''}`} style={center ? { justifyContent: 'center', flex: 1 } : undefined}>
          {!hideHeader && (title || subtitle) && (
            <div className="page-header">
              <div className="titles">
                {eyebrow && <span className="eyebrow">{eyebrow}</span>}
                {title && <h1>{title}</h1>}
                {subtitle && <p className="muted" style={{ fontSize: 15 }}>{subtitle}</p>}
              </div>
              {actions && <div className="actions">{actions}</div>}
            </div>
          )}
          {children}
        </main>
      </div>
      {signedIn && <BottomNav />}
      <Drawer open={drawer} onClose={() => setDrawer(false)} />
    </div>
  );
}

// ---------------------------------------------------------------- controls
export function Button({ variant = 'primary', size, block, loading, children, className = '', disabled, ...props }) {
  const cls = ['btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', className].filter(Boolean).join(' ');
  return (
    <button className={cls} disabled={disabled || loading} {...props}>
      {loading && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Field({ label, error, trailing, leading, hint, children }) {
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <span className={`field-box${error ? ' has-error' : ''}`}>
        {leading}
        {children}
        {trailing}
      </span>
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </label>
  );
}

export function Chip({ selected, children, static: isStatic, className = '', ...props }) {
  if (isStatic) return <span className={`chip static ${className}`}>{children}</span>;
  return <button type="button" aria-pressed={Boolean(selected)} className={`chip${selected ? ' selected' : ''} ${className}`} {...props}>{children}</button>;
}

export function Tabs({ value, onChange, items }) {
  return (
    <div className="tabs" role="tablist">
      {items.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={value === k} className={`tab${value === k ? ' active' : ''}`} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}

export function Progress({ value, tone, thin }) {
  return (
    <div className={`progress${tone ? ` ${tone}` : ''}${thin ? ' thin' : ''}`} role="progressbar" aria-valuenow={Math.round(value || 0)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }} />
    </div>
  );
}

export function ProgressRing({ value = 0, size = 72, stroke = 8, label, color = 'var(--primary)' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--primary-50)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} style={{ transition: 'stroke-dashoffset .5s ease' }} />
      </svg>
      <span className="ring-label" style={{ fontSize: size / 4.6 }}>{label ?? `${Math.round(v)}%`}</span>
    </div>
  );
}

export function Badge({ icon, size = 44, tone = 'light', iconColor, round }) {
  return (
    <div className={`badge badge-${tone}${round ? ' badge-round' : ''}`} style={{ width: size, height: size }}>
      <Icon name={icon} size={Math.round(size * 0.48)} color={iconColor} />
    </div>
  );
}

export function StatCard({ icon, tone = 'light', label, value, hint, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`card stat${onClick ? ' card-link' : ''}`} onClick={onClick}>
      <div className="card-head"><span className="stat-label">{label}</span><Badge icon={icon} size={34} tone={tone} /></div>
      <span className="stat-value">{value}</span>
      {hint && <span className="small muted">{hint}</span>}
    </Tag>
  );
}

const INFO_ICONS = { info: 'info', error: 'error', success: 'check_circle', warn: 'warning' };
export function InfoBox({ icon, children, tone = 'info' }) {
  return (
    <div className={`infobox infobox-${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon name={icon || INFO_ICONS[tone] || 'info'} size={18} />
      <div className="grow">{children}</div>
    </div>
  );
}

export function ListRow({ icon, label, status, done, onClick, danger, sub }) {
  return (
    <button type="button" className={`list-row${danger ? ' danger' : ''}`} onClick={onClick}>
      <Icon name={icon} />
      <span className="grow stack-sm" style={{ gap: 0 }}>
        <span className="list-row-label">{label}</span>
        {sub && <span className="small muted">{sub}</span>}
      </span>
      {status && <span className={`status${done ? ' done' : ''}`}>{status}</span>}
      <Icon name="chevron_right" size={18} color="var(--subtle)" />
    </button>
  );
}

export function SectionTitle({ title, action, onAction }) {
  return (
    <div className="card-head" style={{ marginTop: 4 }}>
      <h2>{title}</h2>
      {action && <button className="link-btn" onClick={onAction}>{action}</button>}
    </div>
  );
}

// ---------------------------------------------------------------- states
export function EmptyState({ icon = 'inbox', title, text, action, onAction, secondary, onSecondary }) {
  return (
    <div className="state">
      <Badge icon={icon} size={72} round />
      <h2>{title}</h2>
      {text && <p className="muted">{text}</p>}
      {action && <Button onClick={onAction}>{action}</Button>}
      {secondary && <Button variant="secondary" onClick={onSecondary}>{secondary}</Button>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', text, onRetry, secondary, onSecondary }) {
  return (
    <div className="state">
      <Badge icon="error" size={72} tone="error" round />
      <h2>{title}</h2>
      {text && <p className="muted">{text}</p>}
      {onRetry && <Button onClick={onRetry}><Icon name="refresh" size={16} />Try again</Button>}
      {secondary && <Button variant="secondary" onClick={onSecondary}>{secondary}</Button>}
    </div>
  );
}

export function Skeleton({ cards = 3, message }) {
  return (
    <div className="stack" aria-busy="true">
      {message && <p className="loading-msg">{message}</p>}
      {Array.from({ length: cards }).map((_, i) => (
        <div className="card skeleton-card" key={i}>
          <div className="row"><div className="sk sk-circle" /><div className="stack-sm grow"><div className="sk" style={{ width: '55%', height: 14 }} /><div className="sk" style={{ width: '30%', height: 10 }} /></div></div>
          <div className="sk" style={{ width: '92%', height: 10 }} />
          <div className="sk" style={{ width: '70%', height: 10 }} />
        </div>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`toggle${on ? ' on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

export function Splash() {
  return (
    <div className="splash">
      <span className="brand-mark" style={{ width: 64, height: 64, borderRadius: 18 }}><Icon name="compass" size={36} /></span>
      <div className="spinner" style={{ color: 'var(--primary)', width: 22, height: 22 }} />
    </div>
  );
}

export const initials = (name = '') =>
  (name || '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';

// ---------------------------------------------------------------- feedback: toasts + confirm dialog
const UIContext = createContext({ toast: () => {}, confirm: async () => false });

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);
  const resolver = useRef(null);

  const toast = useCallback((text, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve;
    setDialog(opts);
  }), []);

  const close = (ok) => { resolver.current?.(ok); resolver.current = null; setDialog(null); };

  useEffect(() => {
    if (!dialog) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog]);

  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}><Icon name={t.tone === 'error' ? 'error' : 'check_circle'} size={18} />{t.text}</div>
        ))}
      </div>
      {dialog && (
        <div className="overlay" onClick={() => close(false)}>
          <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
            <Badge icon={dialog.danger ? 'warning' : dialog.icon || 'help'} tone={dialog.danger ? 'error' : 'light'} size={44} round />
            <h2 id="dlg-title">{dialog.title}</h2>
            {dialog.text && <p className="muted">{dialog.text}</p>}
            <div className="dialog-actions">
              <Button variant="secondary" onClick={() => close(false)}>{dialog.cancelLabel || 'Cancel'}</Button>
              <Button variant={dialog.danger ? 'danger-solid' : 'primary'} onClick={() => close(true)} autoFocus>{dialog.confirmLabel || 'Confirm'}</Button>
            </div>
          </div>
        </div>
      )}
    </UIContext.Provider>
  );
}

export const useUI = () => useContext(UIContext);
