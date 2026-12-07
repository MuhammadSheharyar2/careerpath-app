// Admin panel: overview, users & roles, universities
import { useMemo, useState } from 'react';
import { useAuth } from '../lib/auth';
import { adminStats, adminListProfiles, adminSetRole, getUniversities, saveUniversity, deleteUniversity, clearCatalogCache, useLoad } from '../lib/data';
import { formatPKR } from '../lib/recommend';
import { Screen, Button, Field, Chip, Icon, InfoBox, ErrorState, Skeleton, EmptyState } from '../components/ui';

function Stat({ label, value, icon }) {
  return (
    <div className="card flat">
      <div className="row between"><span className="muted small">{label}</span><Icon name={icon} size={20} color="#1565C0" /></div>
      <b style={{ fontSize: 28, color: '#1565C0' }}>{value}</b>
    </div>
  );
}

export function AdminOverview() {
  const { loading, error, data, reload } = useLoad(adminStats, []);
  return (
    <Screen title="Admin Overview" back={false} nav>
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={2} /> : (
        <>
          <h2>Users</h2>
          <div className="two-col">
            <Stat label="Students" value={data.students} icon="school" />
            <Stat label="Parents" value={data.parents} icon="people" />
            <Stat label="Admins" value={data.admins} icon="person" />
            <Stat label="Parent links" value={data.links} icon="link" />
          </div>
          <h2>Activity</h2>
          <div className="two-col">
            <Stat label="Academic records" value={data.academic} icon="assignment" />
            <Stat label="Assessments done" value={data.assessments} icon="check_circle" />
          </div>
          <h2>Catalog</h2>
          <div className="two-col">
            <Stat label="Universities" value={data.universities} icon="account_balance" />
            <Stat label="Careers" value={data.careers} icon="work" />
          </div>
          <Button variant="secondary" onClick={reload}>Refresh</Button>
        </>
      )}
    </Screen>
  );
}

export function AdminUsers() {
  const { profile } = useAuth();
  const { loading, error, data, reload } = useLoad(adminListProfiles, []);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [msg, setMsg] = useState(null);
  const list = useMemo(() => (data || [])
    .filter((u) => !role || u.role === role)
    .filter((u) => !q || `${u.full_name} ${u.email}`.toLowerCase().includes(q.toLowerCase())), [data, q, role]);

  const change = async (u, newRole) => {
    if (!window.confirm(`Change ${u.full_name || u.email} to ${newRole}?`)) return;
    try { await adminSetRole(u.id, newRole); setMsg({ ok: true, text: 'Role updated.' }); reload(); }
    catch (e) { setMsg({ ok: false, text: e.message }); }
  };

  return (
    <Screen title="Users & Roles" back={false} nav>
      <Field trailing={<Icon name="search" color="#5F6B7A" />}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" /></Field>
      <div className="row-wrap">
        {[['', 'All'], ['student', 'Students'], ['parent', 'Parents'], ['admin', 'Admins']].map(([v, l]) => <Chip key={v} selected={role === v} onClick={() => setRole(v)}>{l}</Chip>)}
      </div>
      {msg && <InfoBox icon={msg.ok ? 'check_circle' : 'error'} tone={msg.ok ? 'info' : 'error'}>{msg.text}</InfoBox>}
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={3} /> : list.length === 0 ? <EmptyState icon="people" title="No users found" /> : list.map((u) => (
        <div className="card flat" key={u.id}>
          <div className="row between">
            <div className="grow"><b>{u.full_name || '—'}</b><div className="muted small">{u.email}</div></div>
            <span className="pill pill-role">{u.role}</span>
          </div>
          <div className="row between">
            <span className="muted small">Joined {new Date(u.created_at).toLocaleDateString()}{u.role === 'student' ? ` · code ${u.link_code}` : ''}</span>
            {u.id === profile.id ? <span className="muted small">You</span> : (
              <select value={u.role} onChange={(e) => change(u, e.target.value)} aria-label="Change role" style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(95,107,122,.4)' }}>
                <option value="student">student</option><option value="parent">parent</option><option value="admin">admin</option>
              </select>
            )}
          </div>
        </div>
      ))}
    </Screen>
  );
}

const EMPTY = { short_name: '', name: '', city: '', fee_per_year: '', min_merit: '', programs: '', requirements: '', hostel: true, website: '' };

function UniversityForm({ initial, onDone, onCancel }) {
  const [f, setF] = useState(initial
    ? { ...initial, programs: initial.programs.join(', '), requirements: initial.requirements.join('\n'), fee_per_year: initial.fee_per_year ?? '', min_merit: initial.min_merit ?? '' }
    : EMPTY);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await saveUniversity({
        ...f,
        fee_per_year: f.fee_per_year === '' ? null : Number(f.fee_per_year),
        min_merit: f.min_merit === '' ? null : Number(f.min_merit),
        programs: f.programs.split(',').map((s) => s.trim()).filter(Boolean),
        requirements: f.requirements.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      clearCatalogCache();
      onDone();
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  return (
    <form className="card tint" onSubmit={submit}>
      <h2>{initial ? `Edit ${initial.short_name}` : 'Add university'}</h2>
      <div className="two-col">
        <Field label="Short name"><input value={f.short_name} onChange={set('short_name')} required /></Field>
        <Field label="City"><input value={f.city} onChange={set('city')} required /></Field>
      </div>
      <Field label="Full name"><input value={f.name} onChange={set('name')} required /></Field>
      <div className="two-col">
        <Field label="Fee per year (PKR)"><input inputMode="numeric" value={f.fee_per_year} onChange={set('fee_per_year')} /></Field>
        <Field label="Min merit (%)"><input inputMode="decimal" value={f.min_merit} onChange={set('min_merit')} /></Field>
      </div>
      <Field label="Programs" hint="Comma separated. Use the same names as careers, e.g. BS Computer Science, MBBS, BBA"><input value={f.programs} onChange={set('programs')} /></Field>
      <Field label="Admission requirements" hint="One per line"><textarea value={f.requirements} onChange={set('requirements')} /></Field>
      <Field label="Website"><input type="url" value={f.website || ''} onChange={set('website')} placeholder="https://" /></Field>
      <label className="row"><input type="checkbox" checked={f.hostel} onChange={set('hostel')} /> Hostel available</label>
      {err && <InfoBox icon="error" tone="error">{err}</InfoBox>}
      <div className="two-col">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  );
}

export function AdminUniversities() {
  const { loading, error, data, reload } = useLoad(() => getUniversities(true), []);
  const [editing, setEditing] = useState(null); // null | 'new' | university
  const [msg, setMsg] = useState('');

  const remove = async (u) => {
    if (!window.confirm(`Delete ${u.short_name}? This cannot be undone.`)) return;
    try { await deleteUniversity(u.id); clearCatalogCache(); setMsg(`${u.short_name} deleted.`); reload(); }
    catch (e) { setMsg(e.message); }
  };
  const done = () => { setEditing(null); setMsg('Saved.'); reload(); };

  return (
    <Screen title="Manage Universities" back={false} nav>
      {editing ? (
        <UniversityForm initial={editing === 'new' ? null : editing} onDone={done} onCancel={() => setEditing(null)} />
      ) : (
        <Button onClick={() => setEditing('new')}><Icon name="add" size={20} />Add University</Button>
      )}
      {msg && <InfoBox>{msg}</InfoBox>}
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={3} /> : data.map((u) => (
        <div className="card flat" key={u.id}>
          <div className="row between">
            <div className="grow"><b>{u.short_name}</b> <span className="muted small">· {u.city}</span><div className="muted small">{formatPKR(u.fee_per_year)}/yr · merit {u.min_merit ?? '—'}%</div></div>
            <button className="icon-btn" aria-label="Edit" onClick={() => setEditing(u)}><Icon name="edit" size={20} color="#1565C0" /></button>
            <button className="icon-btn" aria-label="Delete" onClick={() => remove(u)}><Icon name="delete" size={20} color="#D32F2F" /></button>
          </div>
          <span className="muted small">{u.programs.join(', ')}</span>
        </div>
      ))}
    </Screen>
  );
}
