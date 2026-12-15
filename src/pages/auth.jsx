// Login, Registration (student / parent), Forgot & Reset password, Choose role (after Google sign-up)
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, siteUrl } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { updateMyProfile } from '../lib/data';
import { Button, Field, Icon, Badge, GoogleLogo, InfoBox, Logo, useUI } from '../components/ui';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Split layout: brand panel on desktop, form on the right
function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <Logo />
        <div className="stack">
          <h2>Smart career guidance, explained step by step.</h2>
          <ul className="check-list" style={{ color: '#D6D2DE' }}>
            {['Recommendations based on marks, interests and parent input', 'Admission chances against real merit lists', 'Universities that fit your budget and city', 'A skill roadmap for every career'].map((t) => (
              <li key={t}><Icon name="check_circle" size={18} color="#E879F9" />{t}</li>
            ))}
          </ul>
        </div>
        <p className="small" style={{ color: '#B8B4C2' }}>Recommendations are guidance, not a final decision.</p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <div className="row between"><Logo /><Link to="/" className="small muted">← Home</Link></div>
          <div className="stack-sm" style={{ marginTop: 8 }}>
            <h1>{title}</h1>
            {subtitle && <p className="muted" style={{ fontSize: 15 }}>{subtitle}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

function GoogleButton({ label = 'Continue with Google' }) {
  const { signInWithGoogle } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setError(''); setBusy(true);
    try { await signInWithGoogle(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <>
      <Button type="button" variant="google" block onClick={go} loading={busy}><GoogleLogo /> {label}</Button>
      {error && <p className="field-error">{error}</p>}
    </>
  );
}

export function PasswordInput({ label = 'Password', value, onChange, placeholder, autoComplete, error, hint }) {
  const [show, setShow] = useState(false);
  return (
    <Field
      label={label}
      error={error}
      hint={hint}
      leading={<Icon name="lock" size={18} />}
      trailing={
        <button type="button" className="icon-btn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
          <Icon name={show ? 'visibility_off' : 'visibility'} size={18} />
        </button>
      }
    >
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} />
    </Field>
  );
}

// 0-3: length ≥ 8, letters + numbers, mixed case or symbol
export const passwordStrength = (pw) =>
  !pw ? 0 : [pw.length >= 8, /[a-z]/i.test(pw) && /\d/.test(pw), /[A-Z]/.test(pw) && /[a-z]/.test(pw) || /[^a-z0-9]/i.test(pw)].filter(Boolean).length;

function StrengthMeter({ pw }) {
  const s = passwordStrength(pw);
  if (!pw) return null;
  return (
    <div className="stack-sm" style={{ gap: 4 }}>
      <div className={`pw-meter ${s <= 1 ? 'weak' : s === 2 ? 'ok' : ''}`}>{[0, 1, 2].map((i) => <span key={i} className={i < s ? 'on' : ''} />)}</div>
      <span className="small muted">{['Too weak', 'Weak — add numbers and more characters', 'Good — add a capital letter or symbol', 'Strong password'][s]}</span>
    </div>
  );
}

export function validatePassword(pw, confirm) {
  if (!pw || pw.length < 8) return 'Use at least 8 characters.';
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'Use both letters and numbers.';
  if (confirm !== undefined && pw !== confirm) return 'Passwords do not match.';
  return '';
}

function RoleSwitch({ role, onChange }) {
  return (
    <div className="role-switch" role="tablist" aria-label="Account type">
      {[['student', 'school', 'Student'], ['parent', 'people', 'Parent']].map(([k, icon, l]) => (
        <button key={k} type="button" role="tab" aria-selected={role === k} className={role === k ? 'active' : ''} onClick={() => onChange(k)}>
          <Icon name={icon} size={16} />{l}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Login
export function Login() {
  const navigate = useNavigate();
  const { toast } = useUI();
  const [role, setRole] = useState('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = 'Enter a valid email address.';
    if (!password) errs.password = 'Enter your password.';
    setErrors(errs); setError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    const { data, error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setBusy(false);
      setError(err.message === 'Invalid login credentials' ? 'Wrong email or password.' : err.message === 'Email not confirmed' ? 'Please confirm your email first — check your inbox for the link.' : err.message);
      return;
    }
    const { data: p } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    setBusy(false);
    if (p?.role && p.role !== role && p.role !== 'admin') toast(`This is a ${p.role} account — opening the ${p.role} dashboard.`, 'success');
    navigate(p?.role === 'admin' ? '/admin' : '/home', { replace: true });
  };

  return (
    <AuthLayout title={role === 'student' ? 'Student login' : 'Parent login'} subtitle="Welcome back. Log in to continue your career guidance.">
      <RoleSwitch role={role} onChange={setRole} />
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Email" error={errors.email} leading={<Icon name="mail" size={18} />}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" />
        </Field>
        <PasswordInput value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" error={errors.password} />
        <div style={{ textAlign: 'right', marginTop: -6 }}><Link to="/forgot-password" className="small" style={{ fontWeight: 650 }}>Forgot password?</Link></div>
        {error && <InfoBox tone="error">{error}</InfoBox>}
        <Button type="submit" size="lg" block loading={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
        <div className="divider">OR</div>
        <GoogleButton />
        <p className="muted center-text">New to CareerPath? <Link to={`/register?role=${role}`}><b>Create an account</b></Link></p>
      </form>
    </AuthLayout>
  );
}

// ---------------------------------------------------------------- Register
const LEVELS = [['matric', 'Matric / SSC passed'], ['inter_part1', 'Intermediate Part-I (1st year) done'], ['inter_complete', 'Intermediate completed'], ['a_levels', 'O / A Levels'], ['other', 'Other']];

export function Register() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'parent' ? 'parent' : 'student');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', level: '', city: '', institution: '', agree: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 3) e.name = 'Enter your full name (at least 3 letters).';
    if (!EMAIL_RE.test(form.email.trim())) e.email = 'Enter a valid email address.';
    const pw = validatePassword(form.password);
    if (pw) e.password = pw;
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    if (role === 'student' && !form.level) e.level = 'Choose your current education level.';
    if (!form.agree) e.agree = 'Please accept the terms to continue.';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = validate();
    setErrors(errs); setError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    const meta = { full_name: form.name.trim(), role };
    if (role === 'student') Object.assign(meta, { education_level: form.level, city: form.city.trim(), institution: form.institution.trim() });
    const { data, error: err } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data: meta, emailRedirectTo: `${siteUrl()}/home` },
    });
    setBusy(false);
    if (err) setError(err.message.includes('already registered') ? 'An account with this email already exists. Try logging in.' : err.message);
    else if (!data.session) setSent(true); // email confirmation is on in Supabase
    else navigate('/home', { replace: true });
  };

  if (sent) {
    return (
      <AuthLayout title="Check your email" subtitle={`We sent a confirmation link to ${form.email}.`}>
        <InfoBox tone="success">Open the link in the email to activate your account, then log in. Check your spam folder if you don’t see it within a few minutes.</InfoBox>
        <Button size="lg" block onClick={() => navigate('/login')}>Go to login</Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle={role === 'student' ? 'Get personalised career and university recommendations.' : 'Follow your child’s career guidance and share your preferences.'}>
      <RoleSwitch role={role} onChange={(r) => { setRole(r); setErrors({}); }} />
      <form className="stack" onSubmit={submit} noValidate>
        <Field label="Full name" error={errors.name} leading={<Icon name="person" size={18} />}>
          <input value={form.name} onChange={set('name')} placeholder="e.g. Ayesha Khan" autoComplete="name" />
        </Field>
        <Field label="Email" error={errors.email} leading={<Icon name="mail" size={18} />}>
          <input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" inputMode="email" />
        </Field>
        {role === 'student' && (
          <>
            <Field label="Current education level" error={errors.level} leading={<Icon name="school" size={18} />}>
              <select value={form.level} onChange={set('level')}>
                <option value="">Select your level</option>
                {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <div className="two-col stack-mobile">
              <Field label="City (optional)"><input value={form.city} onChange={set('city')} placeholder="e.g. Peshawar" autoComplete="address-level2" /></Field>
              <Field label="College / school (optional)"><input value={form.institution} onChange={set('institution')} placeholder="e.g. Edwardes College" /></Field>
            </div>
          </>
        )}
        <PasswordInput value={form.password} onChange={set('password')} placeholder="At least 8 characters" autoComplete="new-password" error={errors.password} />
        <StrengthMeter pw={form.password} />
        <PasswordInput label="Confirm password" value={form.confirm} onChange={set('confirm')} placeholder="Type it again" autoComplete="new-password" error={errors.confirm} />
        <label className="row row-top small" style={{ gap: 10 }}>
          <input type="checkbox" checked={form.agree} onChange={set('agree')} style={{ marginTop: 3, width: 16, height: 16 }} />
          <span>I agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.</span>
        </label>
        {errors.agree && <span className="field-error">{errors.agree}</span>}
        {error && <InfoBox tone="error">{error}</InfoBox>}
        <Button type="submit" size="lg" block loading={busy}>{busy ? 'Creating account…' : `Create ${role} account`}</Button>
        <div className="divider">OR</div>
        <GoogleButton label="Sign up with Google" />
        <p className="muted center-text">Already have an account? <Link to="/login"><b>Log in</b></Link></p>
      </form>
    </AuthLayout>
  );
}

// ---------------------------------------------------------------- Forgot / reset password
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) { setError('Enter a valid email address.'); return; }
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${siteUrl()}/reset-password` });
    setBusy(false);
    if (err) setError(err.message); else setSent(true);
  };
  return (
    <AuthLayout title="Reset your password" subtitle="Enter your account email and we’ll send you a secure reset link.">
      {sent ? (
        <>
          <InfoBox tone="success">If an account exists for <b>{email}</b>, a reset link is on its way. Open it on this device to choose a new password.</InfoBox>
          <Link to="/login" className="btn btn-secondary btn-block">Back to login</Link>
        </>
      ) : (
        <form className="stack" onSubmit={submit} noValidate>
          <Field label="Email" error={error} leading={<Icon name="mail" size={18} />}>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" />
          </Field>
          <Button type="submit" size="lg" block loading={busy}>Send reset link</Button>
          <p className="muted center-text"><Link to="/login">Back to login</Link></p>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPassword() {
  const navigate = useNavigate();
  const { session, endRecovery, profile } = useAuth();
  const { toast } = useUI();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const v = validatePassword(pw, confirm);
    if (v) { setError(v); return; }
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (err) { setError(err.message); return; }
    endRecovery();
    toast('Password updated. You are logged in.');
    navigate(profile?.role === 'admin' ? '/admin' : '/home', { replace: true });
  };
  if (!session) {
    return (
      <AuthLayout title="Link expired" subtitle="This reset link is invalid or has expired.">
        <Link to="/forgot-password" className="btn btn-primary btn-block">Request a new link</Link>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Choose a new password" subtitle="Use at least 8 characters with letters and numbers.">
      <form className="stack" onSubmit={submit} noValidate>
        <PasswordInput label="New password" value={pw} onChange={setPw} autoComplete="new-password" />
        <StrengthMeter pw={pw} />
        <PasswordInput label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        {error && <InfoBox tone="error">{error}</InfoBox>}
        <Button type="submit" size="lg" block loading={busy}>Update password</Button>
      </form>
    </AuthLayout>
  );
}

// ---------------------------------------------------------------- Choose role (Google sign-up)
export function ChooseRole() {
  const { profile, refresh, signOut } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('student');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await updateMyProfile(profile.id, { role, onboarded: true });
      await refresh();
      navigate('/home', { replace: true });
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <AuthLayout title={`Hi ${profile?.full_name?.split(' ')[0] || 'there'}!`} subtitle="How will you use CareerPath? You can’t change this later.">
      {[['student', 'school', 'I am a student', 'Enter my marks, take the assessment and get career and university suggestions.'],
        ['parent', 'people', 'I am a parent', 'Link my child’s account, fill the parent questionnaire and follow their progress.']].map(([key, icon, title, text]) => (
        <button key={key} type="button" className={`option${role === key ? ' selected' : ''}`} onClick={() => setRole(key)}>
          <Badge icon={icon} size={44} />
          <span className="stack-sm"><b>{title}</b><span className="muted">{text}</span></span>
        </button>
      ))}
      {error && <InfoBox tone="error">{error}</InfoBox>}
      <Button size="lg" block onClick={save} loading={busy}>Continue</Button>
      <Button variant="secondary" block onClick={signOut}>Log out</Button>
    </AuthLayout>
  );
}
