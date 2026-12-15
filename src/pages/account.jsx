// Profile (personal details, family links) and Settings (preferences, password, help)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { updateMyProfile, unlinkChild, getMyParents, regenerateLinkCode, useLoad } from '../lib/data';
import { Screen, Button, Field, Icon, InfoBox, ListRow, Toggle, Badge, initials, useUI } from '../components/ui';
import { LinkChildCard } from './student';
import { PasswordInput, validatePassword } from './auth';
import { LANGUAGES, getLanguage, setLanguage } from '../lib/i18n';

const LEVELS = { matric: 'Matric / SSC passed', inter_part1: 'Intermediate Part-I done', inter_complete: 'Intermediate completed', a_levels: 'O / A Levels', other: 'Other' };

export function Profile() {
  const { profile, user, kids, refresh, signOut } = useAuth();
  const { toast, confirm } = useUI();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ full_name: profile.full_name || '', city: profile.city || '', education_level: profile.education_level || '', institution: profile.institution || '' });
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const parents = useLoad(() => (profile.role === 'student' ? getMyParents(profile.id) : Promise.resolve([])), [profile.id]);
  const isStudent = profile.role === 'student';

  const save = async (e) => {
    e.preventDefault();
    if (form.full_name.trim().length < 3) { toast('Enter your full name (at least 3 letters).', 'error'); return; }
    setBusy(true);
    const values = { full_name: form.full_name.trim() };
    if (isStudent) Object.assign(values, { city: form.city.trim() || null, education_level: form.education_level || null, institution: form.institution.trim() || null });
    try { await updateMyProfile(profile.id, values); await refresh(); setEditing(false); toast('Profile updated.'); }
    catch (err) { toast(err.message.includes('column') ? 'Run database update 4 to save these details.' : err.message, 'error'); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(profile.link_code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { toast('Copy not supported — write the code down.', 'error'); }
  };
  const newCode = async () => {
    const ok = await confirm({ title: 'Create a new link code?', text: 'Your old code stops working immediately. Parents already linked stay linked.', confirmLabel: 'Create new code' });
    if (!ok) return;
    try { await regenerateLinkCode(); await refresh(); toast('New link code created.'); } catch (e) { toast(e.message.includes('function') ? 'Run database update 4 to enable this.' : e.message, 'error'); }
  };
  const removeLink = async (parentId, studentId, name) => {
    const ok = await confirm({ title: `Remove ${name}?`, text: 'They will no longer see this information. They can link again only with a valid code.', confirmLabel: 'Remove link', danger: true });
    if (!ok) return;
    try { await unlinkChild(parentId, studentId); await refresh(); parents.reload(); toast('Link removed.'); } catch (e) { toast(e.message, 'error'); }
  };
  const logout = async () => {
    const ok = await confirm({ title: 'Log out?', confirmLabel: 'Log out' });
    if (ok) { await signOut(); navigate('/', { replace: true }); }
  };

  return (
    <Screen title="Profile" subtitle="Your account details and family links." narrow>
      <div className="card">
        <div className="row">
          <div className="avatar">{initials(profile.full_name)}</div>
          <div className="grow stack-sm">
            <h2>{profile.full_name}</h2>
            <span className="small muted">{user?.email}</span>
            <span className="pill pill-role" style={{ alignSelf: 'flex-start' }}>{profile.role}</span>
          </div>
          {!editing && <Button variant="secondary" size="small" onClick={() => setEditing(true)}><Icon name="edit" size={14} />Edit</Button>}
        </div>
        {editing ? (
          <form className="stack" onSubmit={save}>
            <Field label="Full name"><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
            {isStudent && (
              <>
                <Field label="Education level"><select value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })}><option value="">Not set</option>{Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
                <div className="two-col stack-mobile">
                  <Field label="City"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
                  <Field label="College / school"><input value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} /></Field>
                </div>
              </>
            )}
            <div className="row-wrap"><Button type="submit" loading={busy}>Save changes</Button><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button></div>
          </form>
        ) : isStudent && (
          <div className="grid-3" style={{ gap: 8 }}>
            {[['Education', LEVELS[profile.education_level] || 'Not set'], ['City', profile.city || 'Not set'], ['College / school', profile.institution || 'Not set']].map(([k, v]) => (
              <div key={k} className="stack-sm" style={{ gap: 0 }}><span className="small muted">{k}</span><b>{v}</b></div>
            ))}
          </div>
        )}
      </div>

      {isStudent && (
        <div className="card tint">
          <div className="row"><Badge icon="key" size={40} tone="white" /><div className="grow"><h3>Your private parent link code</h3><p className="small muted">Share it only with your parent. They enter it in their CareerPath account.</p></div></div>
          <div className="row between" style={{ flexWrap: 'wrap' }}>
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: 5, color: 'var(--primary)', fontFamily: 'ui-monospace, monospace' }}>{profile.link_code}</span>
            <div className="row-wrap">
              <Button variant="secondary" size="small" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={14} />{copied ? 'Copied' : 'Copy'}</Button>
              <Button variant="secondary" size="small" onClick={newCode}><Icon name="refresh" size={14} />New code</Button>
            </div>
          </div>
          {parents.data?.length > 0 && (
            <div className="stack-sm">
              <span className="label-caps">Linked parents</span>
              {parents.data.map((p) => p.parent && (
                <div className="row between" key={p.parent.id}><span>{p.parent.full_name} <span className="small muted">{p.parent.email}</span></span>
                  <button className="link-btn small" style={{ color: 'var(--red)' }} onClick={() => removeLink(p.parent.id, profile.id, p.parent.full_name)}>Remove</button></div>
              ))}
            </div>
          )}
        </div>
      )}

      {profile.role === 'parent' && (
        <>
          {kids.length > 0 && (
            <div className="card">
              <h3>Linked children</h3>
              {kids.map((k) => (
                <div className="row between" key={k.id}>
                  <span className="row"><div className="avatar sm">{initials(k.full_name)}</div>{k.full_name}</span>
                  <button className="link-btn small" style={{ color: 'var(--red)' }} onClick={() => removeLink(profile.id, k.id, k.full_name)}>Unlink</button>
                </div>
              ))}
            </div>
          )}
          <LinkChildCard />
        </>
      )}

      <div className="stack-sm">
        {isStudent && <ListRow icon="school" label="Academic records" onClick={() => navigate('/academic')} />}
        {isStudent && <ListRow icon="bookmark" label="Saved universities" onClick={() => navigate('/saved')} />}
        {profile.role === 'parent' && <ListRow icon="people" label="Parent questionnaire" onClick={() => navigate('/parent-questionnaire')} />}
        {profile.role === 'admin' && <ListRow icon="dashboard" label="Admin panel" onClick={() => navigate('/admin')} />}
        <ListRow icon="settings" label="Settings" onClick={() => navigate('/settings')} />
        <ListRow icon="logout" label="Log out" danger onClick={logout} />
      </div>
    </Screen>
  );
}

const PREFS_KEY = 'careerpath.prefs';
const readPrefs = () => {
  try { return { reminders: true, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return { reminders: true }; }
};

export function Settings() {
  const { signOut, user } = useAuth();
  const { toast } = useUI();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(readPrefs);
  const [lang, setLang] = useState(getLanguage);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const usesPassword = user?.app_metadata?.providers?.includes('email') ?? true;

  const setPref = (k, v) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const changePassword = async (e) => {
    e.preventDefault();
    const v = validatePassword(pw, pw2);
    if (v) { setErr(v); return; }
    setBusy(true); setErr('');
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setErr(error.message); else { toast('Password updated.'); setPw(''); setPw2(''); }
  };

  return (
    <Screen title="Settings" narrow>
      <div className="card">
        <h3>Preferences</h3>
        <div className="row between"><span>Show progress reminders on the dashboard</span><Toggle on={prefs.reminders} onChange={(v) => setPref('reminders', v)} label="Reminders" /></div>
        <div className="row between">
          <span>Language</span>
          <select className="input-sm" data-no-translate value={lang} onChange={(e) => { setLang(e.target.value); setLanguage(e.target.value); }} aria-label="Language" style={{ maxWidth: 200 }}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </div>
        <p className="small muted">Language changes menus and buttons; career and university details stay in English.</p>
      </div>

      <form className="card" onSubmit={changePassword} noValidate>
        <h3>{usesPassword ? 'Change password' : 'Set a password'}</h3>
        <PasswordInput label="New password" value={pw} onChange={setPw} autoComplete="new-password" placeholder="At least 8 characters" />
        <PasswordInput label="Confirm new password" value={pw2} onChange={setPw2} autoComplete="new-password" />
        {err && <InfoBox tone="error">{err}</InfoBox>}
        <div><Button type="submit" variant="secondary" loading={busy}>Update password</Button></div>
      </form>

      <div className="card">
        <h3>Help & FAQ</h3>
        <details><summary><b>How are careers recommended?</b></summary><p className="muted small">Interest 35%, specialisation 10%, key-subject marks 20%, admission chance 25% and parent preference 10%. <a href="/methodology" onClick={(e) => { e.preventDefault(); navigate('/methodology'); }}>Full method</a>.</p></details>
        <details><summary><b>How does my parent join?</b></summary><p className="muted small">They register as a Parent and enter the private code shown on your Profile. You can remove a parent at any time.</p></details>
        <details><summary><b>Are university fees exact?</b></summary><p className="muted small">Values marked “Sample data” are indicative. Always check the official website.</p></details>
      </div>
      <div className="card flat">
        <h3>About CareerPath</h3>
        <p className="muted small">Version 3.0 · Smart career guidance for intermediate students. Recommendations are guidance, not a final decision.</p>
      </div>
      <Button variant="danger" onClick={async () => { await signOut(); navigate('/', { replace: true }); }}><Icon name="logout" size={16} />Log out</Button>
    </Screen>
  );
}
