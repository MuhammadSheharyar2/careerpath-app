// Profile and Settings (Figma 13, 14)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { updateMyProfile, unlinkChild, getMyParents, useLoad } from '../lib/data';
import { Screen, Button, Field, Icon, InfoBox, ListRow, Toggle, initials } from '../components/ui';
import { LinkChildCard } from './student';
import { LANGUAGES, getLanguage, setLanguage } from '../lib/i18n';

export function Profile() {
  const { profile, user, kids, refresh, signOut } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.full_name || '');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const parents = useLoad(() => (profile.role === 'student' ? getMyParents(profile.id) : Promise.resolve([])), [profile.id]);

  const saveName = async () => {
    try { await updateMyProfile(profile.id, { full_name: name.trim() }); await refresh(); setEditing(false); setMsg('Name updated.'); }
    catch (e) { setMsg(e.message); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(profile.link_code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };
  const logout = async () => { await signOut(); navigate('/', { replace: true }); };
  const remove = async (kid) => {
    if (!window.confirm(`Unlink ${kid.full_name}?`)) return;
    try { await unlinkChild(profile.id, kid.id); await refresh(); } catch (e) { setMsg(e.message); }
  };

  return (
    <Screen title="Profile" nav>
      <div className="state" style={{ margin: 0, padding: 0, gap: 6 }}>
        <div className="avatar">{initials(profile.full_name)}</div>
        {editing ? (
          <div className="row" style={{ width: '100%' }}>
            <div className="grow"><Field><input value={name} onChange={(e) => setName(e.target.value)} aria-label="Full name" /></Field></div>
            <Button className="btn-small" onClick={saveName}>Save</Button>
          </div>
        ) : (
          <div className="row" style={{ gap: 4 }}>
            <h2>{profile.full_name}</h2>
            <button className="icon-btn" aria-label="Edit name" onClick={() => setEditing(true)}><Icon name="edit" size={18} color="#5F6B7A" /></button>
          </div>
        )}
        <p className="muted small">{user?.email}</p>
        <span className="pill pill-role">{profile.role}</span>
      </div>
      {msg && <InfoBox>{msg}</InfoBox>}

      {profile.role === 'student' && (
        <div className="card tint">
          <h3>Your parent link code</h3>
          <div className="row between">
            <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: 4, color: '#1565C0' }}>{profile.link_code}</span>
            <Button variant="secondary" className="btn-small" onClick={copy}>{copied ? 'Copied!' : 'Copy'}</Button>
          </div>
          <p className="muted small">Your parent enters this code in their CareerPath account to see your progress and fill the parent questionnaire.</p>
          {parents.data?.length > 0 && <p className="small">Linked parents: <b>{parents.data.map((p) => p.parent?.full_name).join(', ')}</b></p>}
        </div>
      )}

      {profile.role === 'parent' && (
        <>
          {kids.length > 0 && (
            <div className="card flat">
              <h3>Linked children</h3>
              {kids.map((k) => (
                <div className="row between" key={k.id}>
                  <span>{k.full_name}</span>
                  <button className="link-btn" style={{ color: '#D32F2F' }} onClick={() => remove(k)}>Unlink</button>
                </div>
              ))}
            </div>
          )}
          <LinkChildCard />
        </>
      )}

      {profile.role === 'student' && <ListRow icon="school" label="Edit Academic Record" onClick={() => navigate('/academic')} />}
      {profile.role === 'student' && <ListRow icon="bookmark" label="Saved Universities" onClick={() => navigate('/saved')} />}
      {profile.role !== 'admin' && <ListRow icon="people" label="Parent Questionnaire" onClick={() => navigate('/parent-questionnaire')} />}
      {profile.role === 'admin' && <ListRow icon="dashboard" label="Admin Panel" onClick={() => navigate('/admin')} />}
      <ListRow icon="settings" label="Settings" onClick={() => navigate('/settings')} />
      <ListRow icon="logout" label="Log Out" danger onClick={logout} />
    </Screen>
  );
}

const PREFS_KEY = 'careerpath.prefs';
const readPrefs = () => {
  try { return { notifications: true, reminders: true, email: false, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; }
  catch { return { notifications: true, reminders: true, email: false }; }
};

export function Settings() {
  const { signOut, user } = useAuth();
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(readPrefs);
  const [lang, setLang] = useState(getLanguage);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState(null);
  const [help, setHelp] = useState(false);
  const usesPassword = user?.app_metadata?.providers?.includes('email') ?? true;

  const setPref = (k, v) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const changePassword = async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Password updated.' });
    if (!error) setPw('');
  };

  return (
    <Screen title="Settings">
      <span className="label-caps">Preferences</span>
      <div className="card flat" style={{ gap: 0, padding: '4px 16px' }}>
        {[['notifications', 'Notifications'], ['reminders', 'Deadline reminders'], ['email', 'Email updates']].map(([k, l]) => (
          <div className="row between" style={{ padding: '12px 0' }} key={k}><span>{l}</span><Toggle on={prefs[k]} onChange={(v) => setPref(k, v)} label={l} /></div>
        ))}
        <div className="row between" style={{ padding: '12px 0' }}>
          <span>Language</span>
          <select data-no-translate value={lang} onChange={(e) => { setLang(e.target.value); setLanguage(e.target.value); }} aria-label="Language"
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(95,107,122,.4)', background: '#fff', maxWidth: 190 }}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </div>
      </div>

      <span className="label-caps">Account</span>
      <form className="card flat" onSubmit={changePassword}>
        <h3>{usesPassword ? 'Change password' : 'Set a password'}</h3>
        <Field><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (min 6 characters)" minLength={6} required autoComplete="new-password" /></Field>
        {msg && <InfoBox icon={msg.ok ? 'check_circle' : 'error'} tone={msg.ok ? 'info' : 'error'}>{msg.text}</InfoBox>}
        <Button type="submit" variant="secondary" disabled={pw.length < 6}>Update Password</Button>
      </form>

      <span className="label-caps">Help &amp; About</span>
      <ListRow icon="help" label="Help & FAQ" onClick={() => setHelp(!help)} />
      {help && (
        <div className="card flat muted">
          <p><b>How are careers recommended?</b> 35% your marks, 45% your assessment answers and 20% your parents' preferred fields.</p>
          <p><b>How does my parent join?</b> They register as a Parent and enter the code shown on your Profile.</p>
          <p><b>Are university fees exact?</b> No, they are sample values. Always check the university website.</p>
        </div>
      )}
      <div className="card flat">
        <h3>About CareerPath</h3>
        <p className="muted">Version 1.0 · Smart career guidance for intermediate students. Recommendations are guidance, not a final decision.</p>
      </div>
      <Button variant="danger" onClick={async () => { await signOut(); navigate('/', { replace: true }); }}><Icon name="logout" size={20} />Log Out</Button>
    </Screen>
  );
}
