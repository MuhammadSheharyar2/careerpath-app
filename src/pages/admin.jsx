// Admin: overview, users & roles, universities, careers, assessment questions.
// Every write is also protected in the database by RLS (only role = 'admin' may change catalog data).
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import {
  adminStats, adminListProfiles, adminSetRole, getUniversities, saveUniversity, deleteUniversity, clearCatalogCache,
  getCareers, saveCareer, deleteCareer, adminListQuestions, adminSaveQuestion, adminDeleteQuestion, useLoad,
} from '../lib/data';
import { formatPKR, FIELDS, QUESTIONS } from '../lib/recommend';
import { Screen, Button, Field, Chip, Icon, InfoBox, ErrorState, Skeleton, EmptyState, StatCard, Progress, useUI } from '../components/ui';
import { SampleBadge } from './universities';

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function AdminOverview() {
  const navigate = useNavigate();
  const { loading, error, data, reload } = useLoad(adminStats, []);
  return (
    <Screen title="Admin overview" eyebrow="Administration" subtitle="Usage of CareerPath at a glance." back={false}
      actions={<Button variant="secondary" onClick={reload}><Icon name="refresh" size={16} />Refresh</Button>}>
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={2} /> : (
        <>
          <div className="grid-4">
            <StatCard icon="school" label="Students" value={data.students} onClick={() => navigate('/admin/users')} />
            <StatCard icon="people" tone="teal" label="Parents" value={data.parents} hint={`${data.links} parent–child links`} onClick={() => navigate('/admin/users')} />
            <StatCard icon="account_balance" tone="amber" label="Universities" value={data.universities} onClick={() => navigate('/admin/universities')} />
            <StatCard icon="work" tone="violet" label="Careers" value={data.careers} onClick={() => navigate('/admin/careers')} />
          </div>
          <div className="grid-2">
            <div className="card">
              <h2>Student progress funnel</h2>
              {[['Academic records entered', data.academic], ['Assessments completed', data.assessments], ['Parent questionnaires', data.parentForms], ['Recommendations generated', data.recs]].map(([l, v]) => (
                <div className="stack-sm" key={l} style={{ gap: 4 }}>
                  <div className="row between small"><span className="muted">{l}</span><b>{v} <span className="muted">({pct(v, data.students)}%)</span></b></div>
                  <Progress value={pct(v, data.students)} thin />
                </div>
              ))}
            </div>
            <div className="card">
              <h2>Accounts</h2>
              {[['Students', data.students], ['Parents', data.parents], ['Admins', data.admins]].map(([l, v]) => (
                <div className="row between" key={l} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span className="muted">{l}</span><b>{v}</b></div>
              ))}
              <div className="row between" style={{ padding: '6px 0' }}><span className="muted">Skills completed (all students)</span><b>{data.skills}</b></div>
              <InfoBox>New users never become admins automatically. Promote a user from <b>Users</b>; the database also blocks self-promotion.</InfoBox>
            </div>
          </div>
        </>
      )}
    </Screen>
  );
}

export function AdminUsers() {
  const { profile } = useAuth();
  const { confirm, toast } = useUI();
  const { loading, error, data, reload } = useLoad(adminListProfiles, []);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const list = useMemo(() => (data || [])
    .filter((u) => !role || u.role === role)
    .filter((u) => !q || `${u.full_name} ${u.email}`.toLowerCase().includes(q.toLowerCase())), [data, q, role]);

  const change = async (u, newRole) => {
    const ok = await confirm({ title: `Make ${u.full_name || u.email} ${newRole === 'admin' ? 'an admin' : `a ${newRole}`}?`, text: newRole === 'admin' ? 'Admins can see all student data and edit the catalog.' : 'Their dashboard and permissions will change immediately.', confirmLabel: 'Change role', danger: newRole === 'admin' });
    if (!ok) return;
    try { await adminSetRole(u.id, newRole); toast('Role updated.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <Screen title="Users" subtitle="Students, parents and administrators." back={false}>
      <div className="card flat">
        <Field leading={<Icon name="search" size={18} />}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" /></Field>
        <div className="row-wrap">{[['', 'All'], ['student', 'Students'], ['parent', 'Parents'], ['admin', 'Admins']].map(([v, l]) => <Chip key={v} selected={role === v} onClick={() => setRole(v)}>{l}</Chip>)}</div>
      </div>
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={3} /> : list.length === 0 ? <EmptyState icon="people" title="No users found" /> : (
        <div className="card flat table-wrap" style={{ padding: '4px 12px' }}>
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Role</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.full_name || '—'}</b>{u.city && <div className="small muted">{u.city}</div>}</td>
                  <td className="small">{u.email}</td>
                  <td className="small muted nowrap">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td>{u.id === profile.id ? <span className="pill pill-role">{u.role} (you)</span> : (
                    <select className="input-sm" value={u.role} onChange={(e) => change(u, e.target.value)} aria-label={`Role of ${u.full_name}`}>
                      <option value="student">student</option><option value="parent">parent</option><option value="admin">admin</option>
                    </select>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- universities
const EMPTY_UNI = { short_name: '', name: '', city: '', sector: '', fee_per_year: '', min_merit: '', programs: '', requirements: '', aliases: '', hostel: true, website: '', data_status: 'sample', last_verified: '', image_url: '', image_credit: '', image_source: '' };

function UniversityForm({ initial, programs, onDone, onCancel }) {
  const [f, setF] = useState(initial
    ? { ...initial, programs: initial.programs.join(', '), requirements: initial.requirements.join('\n'), aliases: (initial.aliases || []).join(', '), fee_per_year: initial.fee_per_year ?? '', min_merit: initial.min_merit ?? '', sector: initial.sector || '', data_status: initial.data_status || 'sample', last_verified: initial.last_verified || '' }
    : EMPTY_UNI);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const list = (s, sep) => s.split(sep).map((x) => x.trim()).filter(Boolean);

  const submit = async (e) => {
    e.preventDefault();
    if (f.min_merit !== '' && (Number(f.min_merit) < 0 || Number(f.min_merit) > 100)) { setErr('Merit must be between 0 and 100.'); return; }
    if (f.fee_per_year !== '' && Number(f.fee_per_year) < 0) { setErr('Fee cannot be negative.'); return; }
    if (f.website && !/^https:\/\//.test(f.website)) { setErr('Website must start with https://'); return; }
    if (f.image_url && !/^(https:\/\/|\/campus\/)/.test(f.image_url)) { setErr('Campus photo must be an https:// link or a photo in the app (/campus/name.jpg).'); return; }
    if (f.image_url && !f.image_credit) { setErr('Add the photo credit (author and licence) for the campus photo.'); return; }
    if (f.data_status === 'verified' && !f.last_verified) { setErr('Enter the date you checked the official website.'); return; }
    setBusy(true); setErr('');
    try {
      // photo columns come from database update 9; only send them when a photo is set, so saving works before the update too
      const { image_url: imageUrl, image_credit: imageCredit, image_source: imageSource, ...rest } = f;
      const hasPhotoColumns = Boolean(initial && 'image_url' in initial); // true once update 9 is installed
      const photo = imageUrl || hasPhotoColumns ? { image_url: imageUrl || null, image_credit: imageCredit || null, image_source: imageSource || null } : {};
      await saveUniversity({
        ...rest, ...photo,
        sector: f.sector || null,
        fee_per_year: f.fee_per_year === '' ? null : Number(f.fee_per_year),
        min_merit: f.min_merit === '' ? null : Number(f.min_merit),
        programs: list(f.programs, ','), requirements: list(f.requirements, '\n'), aliases: list(f.aliases, ','),
        last_verified: f.last_verified || null,
      });
      clearCatalogCache();
      onDone();
    } catch (ex) { setErr(ex.message.includes('aliases') ? 'Run database update 4 (supabase/migration-004-v3.sql) first.' : /image_(url|credit|source)/.test(ex.message) ? 'Campus photos need database update 9 (supabase/migration-009-university-photos.sql) first.' : ex.message); } finally { setBusy(false); }
  };

  return (
    <form className="card highlight" onSubmit={submit}>
      <h2>{initial ? `Edit ${initial.short_name}` : 'Add university'}</h2>
      <div className="grid-3" style={{ gap: 12 }}>
        <Field label="Short name"><input value={f.short_name} onChange={set('short_name')} required /></Field>
        <Field label="City"><input value={f.city} onChange={set('city')} required /></Field>
        <Field label="Type"><select value={f.sector} onChange={set('sector')}><option value="">Unknown</option><option value="public">Public</option><option value="private">Private</option></select></Field>
      </div>
      <Field label="Full name"><input value={f.name} onChange={set('name')} required /></Field>
      <Field label="Other names / abbreviations" hint="Comma separated. Used by search, e.g. FAST, FAST-NUCES, NUCES"><input value={f.aliases} onChange={set('aliases')} /></Field>
      <div className="grid-3" style={{ gap: 12 }}>
        <Field label="Fee per year (PKR)"><input inputMode="numeric" value={f.fee_per_year} onChange={set('fee_per_year')} /></Field>
        <Field label="Minimum merit (%)"><input inputMode="decimal" value={f.min_merit} onChange={set('min_merit')} /></Field>
        <Field label="Website"><input type="url" value={f.website || ''} onChange={set('website')} placeholder="https://" /></Field>
      </div>
      <div className="grid-2">
        <Field label="Campus photo URL" hint="A photo of this university's own campus (official site or a freely licensed source)."><input value={f.image_url || ''} onChange={set('image_url')} placeholder="/campus/name.jpg or https://" /></Field>
        <Field label="Photo credit" hint="Author and licence, e.g. Name, CC BY-SA 4.0, via Wikimedia Commons"><input value={f.image_credit || ''} onChange={set('image_credit')} /></Field>
      </div>
      <Field label="Photo source page"><input type="url" value={f.image_source || ''} onChange={set('image_source')} placeholder="https://" /></Field>
      <Field label="Programs" hint={`Comma separated, using career degree names: ${programs.join(', ')}`}><input value={f.programs} onChange={set('programs')} /></Field>
      <Field label="Admission requirements" hint="One per line"><textarea value={f.requirements} onChange={set('requirements')} /></Field>
      <div className="grid-3" style={{ gap: 12 }}>
        <Field label="Data status"><select value={f.data_status} onChange={set('data_status')}><option value="sample">Sample (not checked)</option><option value="verified">Verified from official website</option></select></Field>
        <Field label="Checked on"><input type="date" value={f.last_verified || ''} onChange={set('last_verified')} /></Field>
        <label className="row" style={{ alignSelf: 'end', minHeight: 46 }}><input type="checkbox" checked={f.hostel} onChange={set('hostel')} /> Hostel available</label>
      </div>
      {err && <InfoBox tone="error">{err}</InfoBox>}
      <div className="row-wrap"><Button type="submit" loading={busy}>Save</Button><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}

export function AdminUniversities() {
  const { confirm, toast } = useUI();
  const { loading, error, data, reload } = useLoad(() => Promise.all([getUniversities(true), getCareers()]), []);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');

  const remove = async (u) => {
    const ok = await confirm({ title: `Delete ${u.short_name}?`, text: 'It will also be removed from every student’s saved list. This cannot be undone.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await deleteUniversity(u.id); clearCatalogCache(); toast(`${u.short_name} deleted.`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const done = () => { setEditing(null); toast('University saved.'); reload(); };
  const [unis, careers] = data || [[], []];
  const list = unis.filter((u) => !q || `${u.short_name} ${u.name} ${u.city}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Screen title="Universities" subtitle={`${unis.length} universities · ${unis.filter((u) => u.data_status === 'verified').length} verified`} back={false}
      actions={!editing && <Button onClick={() => setEditing('new')}><Icon name="add" size={16} />Add university</Button>}>
      {editing && <UniversityForm initial={editing === 'new' ? null : editing} programs={[...new Set(careers.map((c) => c.program))]} onDone={done} onCancel={() => setEditing(null)} />}
      <Field leading={<Icon name="search" size={18} />}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter universities" /></Field>
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={3} /> : (
        <div className="card flat table-wrap" style={{ padding: '4px 12px' }}>
          <table className="table">
            <thead><tr><th>University</th><th>City</th><th>Fee / merit</th><th>Data</th><th /></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.short_name}</b><div className="small muted">{u.programs.length} programs{u.sector ? ` · ${u.sector}` : ''}</div></td>
                  <td className="small">{u.city}</td>
                  <td className="small nowrap">{formatPKR(u.fee_per_year)}<div className="muted">{u.min_merit ?? '—'}%</div></td>
                  <td><SampleBadge u={u} /></td>
                  <td className="nowrap">
                    <button className="icon-btn" aria-label={`Edit ${u.short_name}`} onClick={() => { setEditing(u); window.scrollTo(0, 0); }}><Icon name="edit" size={18} /></button>
                    <button className="icon-btn" aria-label={`Delete ${u.short_name}`} onClick={() => remove(u)}><Icon name="delete" size={18} color="var(--red)" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- careers
const EMPTY_CAREER = { slug: '', name: '', field: 'tech', program: '', key_subjects: '', skills: '', description: '', education_path: '', opportunities: '', advantages: '', challenges: '', future_scope: '' };

function CareerForm({ initial, onDone, onCancel }) {
  const isNew = !initial;
  const [f, setF] = useState(initial ? { ...initial, key_subjects: initial.key_subjects.join(', '), skills: initial.skills.join(', '), opportunities: initial.opportunities.join(', ') } : EMPTY_CAREER);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const submit = async (e) => {
    e.preventDefault();
    const slug = (f.slug || f.name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) { setErr('Enter a name.'); return; }
    setBusy(true); setErr('');
    const { roadmap, ...rest } = f;
    try {
      await saveCareer({ ...rest, slug, key_subjects: list(f.key_subjects), skills: list(f.skills), opportunities: list(f.opportunities), ...(roadmap ? { roadmap } : {}) }, isNew);
      onDone();
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  return (
    <form className="card highlight" onSubmit={submit}>
      <h2>{isNew ? 'Add career' : `Edit ${initial.name}`}</h2>
      <div className="grid-3" style={{ gap: 12 }}>
        <Field label="Name"><input value={f.name} onChange={set('name')} required /></Field>
        <Field label="Field"><select value={f.field} onChange={set('field')}>{Object.entries(FIELDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Degree program" hint="Must match university program names"><input value={f.program} onChange={set('program')} required /></Field>
      </div>
      <Field label="Description"><textarea value={f.description || ''} onChange={set('description')} /></Field>
      <div className="grid-2" style={{ gap: 12 }}>
        <Field label="Key subjects" hint="Comma separated, e.g. Mathematics, Physics"><input value={f.key_subjects} onChange={set('key_subjects')} /></Field>
        <Field label="Skills" hint="Comma separated"><input value={f.skills} onChange={set('skills')} /></Field>
      </div>
      <Field label="Education path"><input value={f.education_path || ''} onChange={set('education_path')} /></Field>
      <Field label="Job roles" hint="Comma separated"><input value={f.opportunities} onChange={set('opportunities')} /></Field>
      <div className="grid-3" style={{ gap: 12 }}>
        <Field label="Advantages"><textarea value={f.advantages || ''} onChange={set('advantages')} /></Field>
        <Field label="Challenges"><textarea value={f.challenges || ''} onChange={set('challenges')} /></Field>
        <Field label="Future scope"><input value={f.future_scope || ''} onChange={set('future_scope')} /></Field>
      </div>
      {err && <InfoBox tone="error">{err}</InfoBox>}
      <div className="row-wrap"><Button type="submit" loading={busy}>Save</Button><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}

export function AdminCareers() {
  const { confirm, toast } = useUI();
  const { loading, error, data, reload } = useLoad(() => { clearCatalogCache(); return getCareers(); }, []);
  const [editing, setEditing] = useState(null);
  const remove = async (c) => {
    const ok = await confirm({ title: `Delete ${c.name}?`, text: 'Students will no longer see this career, and its skill progress will be removed.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await deleteCareer(c.slug); toast(`${c.name} deleted.`); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Screen title="Careers" subtitle="Career information shown to students. Skill roadmaps are loaded from the database." back={false}
      actions={!editing && <Button onClick={() => setEditing('new')}><Icon name="add" size={16} />Add career</Button>}>
      {editing && <CareerForm initial={editing === 'new' ? null : editing} onDone={() => { setEditing(null); toast('Career saved.'); reload(); }} onCancel={() => setEditing(null)} />}
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={3} /> : (
        <div className="grid-2">
          {data.map((c) => (
            <div className="card flat" key={c.slug}>
              <div className="card-head">
                <div><b>{c.name}</b><div className="small muted">{FIELDS[c.field]} · {c.program}</div></div>
                <div className="row" style={{ gap: 0 }}>
                  <button className="icon-btn" aria-label={`Edit ${c.name}`} onClick={() => { setEditing(c); window.scrollTo(0, 0); }}><Icon name="edit" size={18} /></button>
                  <button className="icon-btn" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}><Icon name="delete" size={18} color="var(--red)" /></button>
                </div>
              </div>
              <div className="row-wrap">{c.skills.map((s) => <Chip key={s} static>{s}</Chip>)}</div>
              <span className="small muted">{c.roadmap?.length ? `${c.roadmap.length} roadmap skills` : 'No roadmap yet (uses skills list)'}</span>
            </div>
          ))}
        </div>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- assessment questions
const TAGS = (careers) => [...Object.entries(FIELDS).map(([k, l]) => [k, `Field: ${l}`]), ...careers.map((c) => [c.slug, `Career: ${c.name}`])];

function QuestionForm({ initial, careers, nextPos, onDone, onCancel }) {
  const [f, setF] = useState(initial || { id: `q${Date.now().toString(36)}`, position: nextPos, category: 'interest', text: '', options: [['tech', ''], ['engineering', ''], ['medical', ''], ['business', '']], active: true });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setOpt = (i, j, v) => setF({ ...f, options: f.options.map((o, k) => (k === i ? (j === 0 ? [v, o[1]] : [o[0], v]) : o)) });
  const submit = async (e) => {
    e.preventDefault();
    const opts = f.options.filter((o) => o[1].trim());
    if (!f.text.trim()) { setErr('Enter the question.'); return; }
    if (opts.length < 2) { setErr('Give at least two answer options.'); return; }
    if (new Set(opts.map((o) => o[0])).size !== opts.length) { setErr('Each option must point to a different field or career.'); return; }
    setBusy(true); setErr('');
    try { await adminSaveQuestion({ ...f, text: f.text.trim(), options: opts.map(([t, l]) => [t, l.trim()]), category: opts.every((o) => o[0] in FIELDS) ? (f.category === 'specialisation' ? 'interest' : f.category) : 'specialisation' }); onDone(); }
    catch (ex) { setErr(ex.message.includes('assessment_questions') ? 'Run database update 4 (supabase/migration-004-v3.sql) first.' : ex.message); } finally { setBusy(false); }
  };
  return (
    <form className="card highlight" onSubmit={submit}>
      <h2>{initial ? 'Edit question' : 'Add question'}</h2>
      <div className="grid-3" style={{ gap: 12 }}>
        <Field label="Position"><input inputMode="numeric" value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
        <Field label="Category"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          {['interest', 'subject', 'ambition', 'problem_solving', 'environment', 'skills', 'personality', 'specialisation'].map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
        </select></Field>
        <label className="row" style={{ alignSelf: 'end', minHeight: 46 }}><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active</label>
      </div>
      <Field label="Question"><input value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} required /></Field>
      {f.options.map(([tag, label], i) => (
        <div className="grid-2" style={{ gap: 10 }} key={i}>
          <Field label={`Option ${String.fromCharCode(65 + i)} counts for`}><select value={tag} onChange={(e) => setOpt(i, 0, e.target.value)}>{TAGS(careers).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Answer text"><input value={label} onChange={(e) => setOpt(i, 1, e.target.value)} placeholder="Leave empty to remove" /></Field>
        </div>
      ))}
      <InfoBox>Options that count for a <b>field</b> feed the 35% interest factor; options that name a <b>career</b> feed the 10% specialisation factor.</InfoBox>
      {err && <InfoBox tone="error">{err}</InfoBox>}
      <div className="row-wrap"><Button type="submit" loading={busy}>Save</Button><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}

export function AdminAssessment() {
  const { confirm, toast } = useUI();
  const { loading, error, data, reload } = useLoad(() => Promise.all([adminListQuestions().catch(() => null), getCareers()]), []);
  const [editing, setEditing] = useState(null);
  const [rows, careers] = data || [[], []];
  const remove = async (q) => {
    const ok = await confirm({ title: 'Delete this question?', text: 'Saved answers to it are ignored from now on. Consider making it inactive instead.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await adminDeleteQuestion(q.id); toast('Question deleted.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const toggle = async (q) => {
    try { await adminSaveQuestion({ ...q, active: !q.active }); toast(q.active ? 'Question hidden.' : 'Question active.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <Screen title="Assessment questions" subtitle="Questions students answer in the career assessment." back={false}
      actions={rows && !editing && <Button onClick={() => setEditing('new')}><Icon name="add" size={16} />Add question</Button>}>
      {error ? <ErrorState text={error} onRetry={reload} /> : loading ? <Skeleton cards={3} /> : rows === null ? (
        <InfoBox tone="warn">The questions table is not installed yet. Run <b>supabase/migration-004-v3.sql</b> in Supabase. Until then the app uses its {QUESTIONS.length} built-in questions.</InfoBox>
      ) : (
        <>
          {editing && <QuestionForm initial={editing === 'new' ? null : editing} careers={careers} nextPos={rows.length + 1} onDone={() => { setEditing(null); toast('Question saved.'); reload(); }} onCancel={() => setEditing(null)} />}
          <span className="small muted">{rows.filter((r) => r.active).length} active · {rows.length} total</span>
          {rows.map((q) => (
            <div className="card flat" key={q.id} style={{ opacity: q.active ? 1 : 0.6 }}>
              <div className="card-head">
                <div className="row row-top"><span className="step-num">{q.position}</span><div><b>{q.text}</b><div className="small muted" style={{ textTransform: 'capitalize' }}>{q.category.replace('_', ' ')}{q.active ? '' : ' · hidden'}</div></div></div>
                <div className="row" style={{ gap: 0 }}>
                  <button className="icon-btn" aria-label={q.active ? 'Hide' : 'Show'} onClick={() => toggle(q)}><Icon name={q.active ? 'visibility' : 'visibility_off'} size={18} /></button>
                  <button className="icon-btn" aria-label="Edit" onClick={() => { setEditing(q); window.scrollTo(0, 0); }}><Icon name="edit" size={18} /></button>
                  <button className="icon-btn" aria-label="Delete" onClick={() => remove(q)}><Icon name="delete" size={18} color="var(--red)" /></button>
                </div>
              </div>
              <div className="row-wrap">{q.options.map(([t, l]) => <Chip key={t} static>{l} <span className="small muted">→ {FIELDS[t] || careers.find((c) => c.slug === t)?.name || t}</span></Chip>)}</div>
            </div>
          ))}
        </>
      )}
    </Screen>
  );
}
