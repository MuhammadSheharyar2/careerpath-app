// Welcome, Login, Registration, Choose Role (Figma screens 01–03)
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, siteUrl } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { updateMyProfile } from '../lib/data';
import { Screen, Button, Field, Chip, Icon, Badge, GoogleLogo, InfoBox } from '../components/ui';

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
      <Button variant="google" onClick={go} disabled={busy}><GoogleLogo /> {label}</Button>
      {error && <p className="field-error">{error}</p>}
    </>
  );
}

function PasswordInput({ value, onChange, placeholder, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <Field
      label="Password"
      trailing={
        <button type="button" className="icon-btn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
          <Icon name={show ? 'visibility_off' : 'visibility'} color="#5F6B7A" />
        </button>
      }
    >
      <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} required minLength={6} />
    </Field>
  );
}

export function Welcome() {
  const navigate = useNavigate();
  return (
    <div className="screen">
      <main className="content welcome">
        <Badge icon="school" size={112} />
        <h1>CareerPath</h1>
        <p className="muted">
          Smart career guidance for intermediate students, based on your marks, a short assessment and your parents' input.
        </p>
        <div className="stack" style={{ width: '100%', gap: 12, padding: '8px 0' }}>
          {[['school', 'Add your academic record'], ['assignment', 'Take the career assessment'], ['work', 'Explore careers and universities']].map(([i, t]) => (
            <div className="feature" key={t}><Badge icon={i} size={36} /><span>{t}</span></div>
          ))}
        </div>
        <div className="spacer" />
        <Button onClick={() => navigate('/register')}>Get Started</Button>
        <Button variant="secondary" onClick={() => navigate('/login')}>I already have an account</Button>
        <p className="muted small">Recommendations are guidance, not a final decision.</p>
        <p className="muted small"><Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms of Service</Link></p>
      </main>
    </div>
  );
}

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) setError(err.message === 'Invalid login credentials' ? 'Wrong email or password.' : err.message);
    else navigate('/home', { replace: true });
  };

  const forgot = async () => {
    setError(''); setInfo('');
    if (!email) { setError('Type your email first, then tap "Forgot password?".'); return; }
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/settings` });
    if (err) setError(err.message);
    else setInfo('Password reset link sent. Open it, then set a new password in Settings.');
  };

  return (
    <Screen title="Log In">
      <form className="stack" onSubmit={submit}>
        <h1>Welcome back</h1>
        <p className="muted">Log in to continue your career guidance.</p>
        <Field label="Email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e.g. ali.khan@email.com" autoComplete="email" required /></Field>
        <PasswordInput value={password} onChange={setPassword} placeholder="Your password" autoComplete="current-password" />
        <div style={{ textAlign: 'right' }}><button type="button" className="link-btn" onClick={forgot}>Forgot password?</button></div>
        {error && <InfoBox icon="error" tone="error">{error}</InfoBox>}
        {info && <InfoBox>{info}</InfoBox>}
        <Button type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log In'}</Button>
        <div className="divider">OR</div>
        <GoogleButton />
        <p className="muted center-text">Don't have an account? <Link to="/register"><b>Register</b></Link></p>
      </form>
    </Screen>
  );
}

export function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' });
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: { data: { full_name: form.name, role: form.role }, emailRedirectTo: `${siteUrl()}/home` },
    });
    setBusy(false);
    if (err) setError(err.message);
    else if (!data.session) setSent(true); // email confirmation is switched on in Supabase
    else navigate('/home', { replace: true });
  };

  if (sent) {
    return (
      <Screen title="Create Account">
        <div className="state">
          <Badge icon="check_circle" size={96} />
          <h2>Check your email</h2>
          <p className="muted">We sent a confirmation link to <b>{form.email}</b>. Open it, then log in.</p>
          <Button onClick={() => navigate('/login')}>Go to Log In</Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Create Account">
      <form className="stack" onSubmit={submit}>
        <h1>Create your account</h1>
        <Field label="Full name"><input value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="e.g. Ali Khan" autoComplete="name" required /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} placeholder="e.g. ali.khan@email.com" autoComplete="email" required /></Field>
        <div className="stack-sm">
          <span className="field-label">I am a</span>
          <div className="row-wrap">
            <Chip selected={form.role === 'student'} onClick={() => set('role')('student')}>Student</Chip>
            <Chip selected={form.role === 'parent'} onClick={() => set('role')('parent')}>Parent</Chip>
          </div>
        </div>
        <PasswordInput value={form.password} onChange={set('password')} placeholder="At least 6 characters" autoComplete="new-password" />
        <p className="muted small">Tap the eye icon to show or hide your password.</p>
        {error && <InfoBox icon="error" tone="error">{error}</InfoBox>}
        <Button type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Register'}</Button>
        <div className="divider">OR</div>
        <GoogleButton label="Sign up with Google" />
        <p className="muted center-text">Already have an account? <Link to="/login"><b>Log In</b></Link></p>
      </form>
    </Screen>
  );
}

// Shown once after Google sign-up, because Google does not tell us the role
export function ChooseRole() {
  const { profile, refresh, signOut } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('student');
  const [error, setError] = useState('');
  const save = async () => {
    try {
      await updateMyProfile(profile.id, { role, onboarded: true });
      await refresh();
      navigate('/home', { replace: true });
    } catch (e) { setError(e.message); }
  };
  return (
    <Screen title="Welcome" back={false}>
      <h1>Hi {profile?.full_name?.split(' ')[0] || 'there'}!</h1>
      <p className="muted">How will you use CareerPath?</p>
      {[['student', 'school', 'I am a student', 'Enter my marks, take the assessment and get career and university suggestions.'],
        ['parent', 'people', 'I am a parent', "Link my child's account, fill the parent questionnaire and see their results."]].map(([key, icon, title, text]) => (
        <button key={key} type="button" className={`option${role === key ? ' selected' : ''}`} onClick={() => setRole(key)}>
          <Badge icon={icon} size={44} />
          <span className="stack-sm"><b>{title}</b><span className="muted">{text}</span></span>
        </button>
      ))}
      {error && <InfoBox icon="error" tone="error">{error}</InfoBox>}
      <div className="spacer" />
      <Button onClick={save}>Continue</Button>
      <Button variant="secondary" onClick={signOut}>Log out</Button>
    </Screen>
  );
}
