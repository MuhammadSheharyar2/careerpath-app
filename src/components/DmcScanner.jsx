// DMC scanner: upload → preview → scan → review & correct → confirm.
// Scanned marks are only suggestions: nothing reaches the academic record until the student has
// checked the rows and confirmed them. On confirmation the parent (Academic Records) fills that level's
// marks and saves them — the scanner and the records page share one academic record.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Button, InfoBox, Progress } from './ui';
import { checkRow, summarize, documentMismatch, normName } from '../lib/marks';
import { SUBJECT_ALIASES } from '../lib/recommend';

const KNOWN_SUBJECTS = Object.keys(SUBJECT_ALIASES).sort();

const LEVELS = { matric: 'Matric (SSC)', inter: 'Intermediate (HSSC)' };
const DETAIL_FIELDS = [
  ['student_name', 'Student name'], ['roll_number', 'Roll number'], ['registration_number', 'Registration number'],
  ['board', 'Board / institution'], ['exam_type', 'Examination'], ['year', 'Year'], ['grade', 'Grade'], ['result', 'Result'],
];
const STEPS = ['Checking photo quality', 'Straightening the page', 'Reading the marks table', 'Checking the numbers'];
const CONF_LABEL = { high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence', unknown: 'Not scored' };
let uid = 0;
const toRow = (s) => ({
  id: (uid += 1), name: s.name || '', obtained: s.obtained ?? '', total: s.total ?? '',
  confidence: s.confidence || 'unknown', conf: s.conf ?? null, needsCheck: Boolean(s.needsCheck), verified: false, note: s.note || '', manual: Boolean(s.manual),
});
const digits = (v) => String(v).replace(/[^0-9]/g, '').slice(0, 4);
const sizeOf = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round(b / 1e3)} KB`);

export default function DmcScanner({ defaultLevel = 'matric', onApply, onManual }) {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | preview | scanning | review | error
  const [progress, setProgress] = useState({ p: 0, text: '' });
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [rows, setRows] = useState([]);
  const [details, setDetails] = useState({});
  const [level, setLevel] = useState(defaultLevel);
  const [levelSure, setLevelSure] = useState(true); // false: the DMC did not say Matric or Inter
  const [applying, setApplying] = useState(false);
  const [doc, setDoc] = useState({ obtained: '', total: '', percentage: '' });
  const [agree, setAgree] = useState(false);
  const [drag, setDrag] = useState(false);
  const [zoom, setZoom] = useState(false);
  const pickRef = useRef(null);
  const camRef = useRef(null);
  const topRef = useRef(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const choose = (f) => {
    if (!f) return;
    if (!/^image\//.test(f.type) && f.type !== 'application/pdf' && !/\.(jpe?g|png|webp|pdf)$/i.test(f.name)) {
      setError('Please choose a photo (JPG, PNG or WebP) or a PDF of your DMC.'); setPhase('error'); return;
    }
    if (f.size > 15e6) { setError('This file is larger than 15 MB. Please choose a smaller photo.'); setPhase('error'); return; }
    if (url) URL.revokeObjectURL(url);
    setFile(f); setUrl(f.type === 'application/pdf' ? '' : URL.createObjectURL(f));
    setPhase('preview'); setError(''); setResult(null);
  };
  const remove = () => { if (url) URL.revokeObjectURL(url); setFile(null); setUrl(''); setPhase('idle'); setResult(null); setError(''); };

  const scan = async () => {
    setPhase('scanning'); setProgress({ p: 1, text: 'Preparing…' }); setError('');
    try {
      const { readDmc } = await import('../lib/scan'); // the OCR engine loads only when needed
      const r = await readDmc(file, (p, text) => setProgress({ p, text }));
      setResult(r);
      if (!r.subjects.length && r.total_obtained === null) {
        setError(r.quality?.tooBlurry
          ? 'This photo is too blurry to read the marks reliably. Please take a new, sharp photo of the DMC in good light — or enter the marks manually.'
          : 'No marks table was found in this image. Make sure the whole marks table is visible, flat and well lit, then try again — or enter the marks manually.');
        setPhase('error');
        return;
      }
      setRows(r.subjects.map(toRow));
      setDetails(Object.fromEntries(DETAIL_FIELDS.map(([k]) => [k, r.details?.[k] ?? ''])));
      // the level is taken from the document; when it is unclear the student must choose it
      const sure = r.level === 'matric' || r.level === 'inter';
      setLevel(sure ? r.level : null);
      setLevelSure(sure);
      setDoc({ obtained: r.total_obtained ?? '', total: r.total_max ?? '', percentage: r.details?.percentage ?? '' });
      setAgree(false);
      setPhase('review');
      setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setError(e.message || 'Scanning failed. Try another photo, or enter the marks manually.');
      setPhase('error');
    }
  };

  // ---- review state ----
  const setRow = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const edit = (id, key, v) => setRow(id, { [key]: key === 'name' ? v : digits(v), verified: true });
  const addRow = () => setRows((rs) => [...rs, toRow({ name: '', manual: true, confidence: 'unknown' })]);
  const dropRow = (id) => setRows((rs) => rs.filter((r) => r.id !== id));

  const checked = useMemo(() => {
    const names = new Map();
    return rows.map((r) => {
      const res = checkRow(r);
      const key = normName(r.name);
      const dup = key && names.has(key);
      if (key) names.set(key, true);
      const pending = r.needsCheck && !r.verified;
      let status = res.status === 'valid' ? (pending ? 'check' : 'ok') : res.status;
      if (dup) status = 'invalid';
      const message = dup ? `${r.name} is listed twice — remove one.` : res.errors[0] || (pending ? r.note || 'Please compare this row with your DMC.' : '');
      return { ...r, status, message };
    });
  }, [rows]);
  const sum = useMemo(() => summarize(rows.map((r) => ({ ...r })), { requireConfirmed: true }), [rows]);
  const mismatch = documentMismatch(sum, doc.obtained === '' ? null : Number(doc.obtained), doc.total === '' ? null : Number(doc.total));
  const blocking = checked.filter((r) => r.status !== 'ok');
  const canApply = rows.length > 0 && blocking.length === 0 && agree && Boolean(level) && !applying;

  const apply = async () => {
    if (!canApply) return;
    setApplying(true);
    const done = await onApply?.({
      level,
      subjects: rows.map((r) => ({ name: r.name.trim(), obtained: Number(r.obtained), total: Number(r.total) })),
      details: {
        ...Object.fromEntries(Object.entries(details).filter(([, v]) => String(v).trim())),
        printed_total_obtained: doc.obtained === '' ? null : Number(doc.obtained),
        printed_total_max: doc.total === '' ? null : Number(doc.total),
        printed_percentage: doc.percentage === '' ? null : Number(doc.percentage),
        scanned_with: result?.source === 'ai' ? 'AI reader' : 'On-device OCR',
        confirmed_at: new Date().toISOString(),
      },
    });
    setApplying(false);
    if (done !== false) remove(); // false: the student cancelled (e.g. kept their saved marks)
  };

  const statusChip = (r) => ({
    ok: <span className="st st-ok"><Icon name="check" size={14} />OK</span>,
    check: <span className="st st-warn"><Icon name="error" size={14} />Check</span>,
    missing: <span className="st st-warn"><Icon name="error" size={14} />Missing</span>,
    incomplete: <span className="st st-warn"><Icon name="error" size={14} />No total</span>,
    invalid: <span className="st st-bad"><Icon name="close" size={14} />Invalid</span>,
  }[r.status]);

  // ---------------------------------------------------------------- render
  return (
    <section className="scanner card" ref={topRef} aria-label="DMC scanner">
      <div className="scanner-head">
        <span className="scanner-ico"><Icon name="scan" size={22} /></span>
        <div className="grow">
          <h3>Scan your DMC</h3>
          <p className="muted small">Upload a photo of your marks certificate. Scanned marks are suggestions — you check and confirm every number before it is used.</p>
        </div>
      </div>

      {phase === 'idle' && (
        <>
          <div
            className={`dropzone${drag ? ' over' : ''}`}
            role="button" tabIndex={0}
            onClick={() => pickRef.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pickRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files?.[0]); }}
          >
            <span className="dz-ico"><Icon name="upload" size={26} /></span>
            <b>Drag & drop your DMC here</b>
            <span className="muted small">or click to choose a file · JPG, PNG, WebP{' '}· PDF needs the AI reader</span>
          </div>
          <div className="row-wrap scanner-actions">
            <Button variant="primary" onClick={() => camRef.current?.click()}><Icon name="camera" size={18} />Take a photo</Button>
            <Button variant="secondary" onClick={() => pickRef.current?.click()}><Icon name="image" size={18} />Choose from gallery</Button>
            {onManual && <Button variant="ghost" onClick={onManual}><Icon name="edit" size={18} />Enter marks manually</Button>}
          </div>
          <ul className="scan-tips">
            <li><Icon name="check" size={14} />Lay the DMC flat in even light, no shadows or glare</li>
            <li><Icon name="check" size={14} />Hold the phone straight above it; the marks table should fill the photo</li>
            <li><Icon name="check" size={14} />Tap the screen to focus — blurry photos are flagged, not guessed</li>
          </ul>
        </>
      )}

      {(phase === 'preview' || phase === 'scanning') && file && (
        <div className="scan-stage">
          <div className={`scan-preview${phase === 'scanning' ? ' scanning' : ''}`}>
            {url ? <img src={url} alt="Your uploaded DMC" /> : <div className="pdf-ph"><Icon name="description" size={40} /><span>{file.name}</span></div>}
            {phase === 'scanning' && <span className="scan-line" aria-hidden="true" />}
          </div>
          <div className="scan-side">
            <div className="file-meta"><Icon name="image" size={18} /><span className="grow ellipsis">{file.name}</span><span className="muted small">{sizeOf(file.size)}</span></div>
            {phase === 'preview' ? (
              <>
                <Button block onClick={scan}><Icon name="scan" size={18} />Scan this DMC</Button>
                <div className="two-col">
                  <Button variant="secondary" onClick={() => pickRef.current?.click()}><Icon name="refresh" size={16} />Replace</Button>
                  <Button variant="ghost" onClick={remove}><Icon name="delete" size={16} />Remove</Button>
                </div>
              </>
            ) : (
              <div className="scan-progress" aria-live="polite">
                <Progress value={Math.max(3, progress.p)} />
                <p className="small"><b>{progress.p}%</b> · {progress.text}</p>
                <ol className="scan-steps">
                  {STEPS.map((s, i) => {
                    const at = progress.p < 8 ? 0 : progress.p < 15 ? 1 : progress.p < 96 ? 2 : 3;
                    return <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''}><span />{s}</li>;
                  })}
                </ol>
                <p className="muted small">Reading happens on your device. It can take up to a minute on older phones.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="stack-sm">
          <InfoBox icon="error" tone="error">{error}</InfoBox>
          {result?.quality?.warnings?.length > 0 && <ul className="q-warn">{result.quality.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <div className="row-wrap">
            {file && <Button onClick={scan}><Icon name="refresh" size={18} />Retry scan</Button>}
            <Button variant="secondary" onClick={() => { remove(); setTimeout(() => pickRef.current?.click(), 0); }}><Icon name="image" size={18} />Choose another image</Button>
            {onManual && <Button variant="ghost" onClick={() => { remove(); onManual(); }}><Icon name="edit" size={18} />Enter marks manually</Button>}
          </div>
          {result?.rawText && (
            <details className="small"><summary>Show the text the scanner could read</summary><pre className="raw">{result.rawText}</pre></details>
          )}
        </div>
      )}

      {phase === 'review' && result && (
        <div className="review">
          <InfoBox icon="info">
            These marks were read by {result.source === 'ai' ? 'the AI reader' : 'the on-device scanner'} and are <b>suggestions only</b>.
            Compare each row with your DMC, correct anything that is wrong, then confirm.
          </InfoBox>
          {result.quality?.warnings?.length > 0 && <ul className="q-warn">{result.quality.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}

          <div className="review-grid">
            <aside className="review-doc">
              {url ? (
                <button type="button" className="doc-thumb" onClick={() => setZoom(true)} aria-label="Open the original DMC full size">
                  <img src={url} alt="Original DMC" />
                  <span className="zoom-hint"><Icon name="search" size={14} />Tap to enlarge</span>
                </button>
              ) : <div className="pdf-ph"><Icon name="description" size={36} /><span>{file?.name}</span></div>}
              <p className="muted small">Original image — kept unchanged on your device. {result.variant ? `Best read: ${result.variant.toLowerCase()}.` : ''}</p>
              <div className="legend">
                <span><i className="cdot high" />High</span><span><i className="cdot medium" />Medium</span><span><i className="cdot low" />Low</span><span><i className="cdot unknown" />Not scored</span>
              </div>
            </aside>

            <div className="review-main">
              <div className="scan-summary">
                <span className="st st-ok"><Icon name="check" size={14} />Scan complete</span>
                <span><b>{rows.length}</b> subject{rows.length === 1 ? '' : 's'} found</span>
                <span>{level ? <>Exam: <b>{LEVELS[level]}</b>{levelSure ? ' (read from the DMC)' : ''}</> : <b className="warn-text">Exam level not clear</b>}</span>
                {blocking.length > 0 && <span className="warn-text"><b>{blocking.length}</b> to check</span>}
              </div>
              <div className="row-wrap">
                <span className="field-label">This DMC is for</span>
                {Object.entries(LEVELS).map(([k, l]) => (
                  <button key={k} type="button" className={`chip${level === k ? ' selected' : ''}`} onClick={() => setLevel(k)}>{l}</button>
                ))}
              </div>
              {!level && <InfoBox icon="error" tone="warn">We could not tell from the DMC whether it is Matric or Intermediate. Please choose one above.</InfoBox>}

              <div className="table-wrap">
                <table className="table review-table">
                  <thead><tr><th>Subject</th><th>Obtained</th><th>Total</th><th>Read quality</th><th>Status</th><th aria-label="Actions" /></tr></thead>
                  <tbody>
                    {checked.map((r) => (
                      <tr key={r.id} className={`rv-${r.status}`}>
                        <td data-label="Subject"><input list="dmc-subjects" value={r.name} onChange={(e) => edit(r.id, 'name', e.target.value)} placeholder="Subject name" aria-label="Subject name" /></td>
                        <td data-label="Obtained"><input className={r.status === 'invalid' ? 'bad' : ''} inputMode="numeric" value={r.obtained} onChange={(e) => edit(r.id, 'obtained', e.target.value)} placeholder="—" aria-label={`${r.name || 'Subject'} obtained marks`} /></td>
                        <td data-label="Total"><input inputMode="numeric" value={r.total} onChange={(e) => edit(r.id, 'total', e.target.value)} placeholder="—" aria-label={`${r.name || 'Subject'} total marks`} /></td>
                        <td data-label="Read quality">
                          {r.manual ? <span className="muted small">Typed by you</span> : (
                            <span className="conf" title={r.conf !== null ? `OCR confidence ${r.conf}/100` : 'No confidence score available'}>
                              <i className={`cdot ${r.confidence}`} />{CONF_LABEL[r.confidence]}{r.conf !== null ? ` (${r.conf})` : ''}
                            </span>
                          )}
                        </td>
                        <td data-label="Status">
                          {statusChip(r)}
                          {r.message && <div className="rv-msg">{r.message}</div>}
                        </td>
                        <td className="rv-actions">
                          {r.status === 'check' && <button type="button" className="icon-btn ok" onClick={() => setRow(r.id, { verified: true })} title="I checked this row — it matches my DMC"><Icon name="check" size={18} /><span>Looks right</span></button>}
                          <button type="button" className="icon-btn" onClick={() => dropRow(r.id)} title="Remove this row" aria-label={`Remove ${r.name || 'row'}`}><Icon name="delete" size={18} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <datalist id="dmc-subjects">{KNOWN_SUBJECTS.map((n) => <option key={n} value={n} />)}</datalist>
              <Button variant="secondary" size="sm" onClick={addRow}><Icon name="add" size={16} />Add a missing subject</Button>

              <div className="calc-grid">
                <div className="calc">
                  <span className="label-caps">Calculated from verified rows</span>
                  <b className="calc-big">{sum.percent !== null ? `${sum.percent}%` : '—'}</b>
                  <span className="muted small">{sum.used ? `${sum.obtained} / ${sum.total} · unobtained ${sum.total - sum.obtained} · ${sum.used} of ${rows.length} subjects` : 'No verified rows yet'}</span>
                </div>
                <div className="calc doc">
                  <span className="label-caps">Printed on the DMC (as read)</span>
                  <div className="two-col">
                    <label className="mini"><span>Total obtained</span><input inputMode="numeric" value={doc.obtained} onChange={(e) => setDoc({ ...doc, obtained: digits(e.target.value) })} placeholder="—" /></label>
                    <label className="mini"><span>Out of</span><input inputMode="numeric" value={doc.total} onChange={(e) => setDoc({ ...doc, total: digits(e.target.value) })} placeholder="—" /></label>
                  </div>
                  {doc.percentage !== '' && doc.percentage !== null && <span className="muted small">Printed percentage: {doc.percentage}%</span>}
                </div>
              </div>
              {sum.excluded.length > 0 && (
                <InfoBox icon="error" tone="warn">
                  Not counted in the percentage until fixed or confirmed: {sum.excluded.map((e) => e.name).join(', ')}.
                </InfoBox>
              )}
              {mismatch && <InfoBox icon="error" tone="warn">{mismatch}</InfoBox>}

              <details className="details-card">
                <summary>Student & exam details (as read — please check)</summary>
                <div className="detail-grid">
                  {DETAIL_FIELDS.map(([k, label]) => (
                    <label key={k} className="mini"><span>{label}</span><input value={details[k] ?? ''} onChange={(e) => setDetails({ ...details, [k]: e.target.value })} placeholder="Not found" /></label>
                  ))}
                </div>
              </details>

              <label className="confirm-box">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>I have compared these marks with my DMC and they are correct.</span>
              </label>
              {blocking.length > 0 && (
                <p className="small warn-text">{blocking.length} row{blocking.length === 1 ? '' : 's'} still need{blocking.length === 1 ? 's' : ''} attention before the marks can be used.</p>
              )}
              <div className="row-wrap">
                <Button onClick={apply} disabled={!canApply}><Icon name="check" size={18} />{applying ? 'Saving…' : level ? `Save to my ${level === 'matric' ? 'Matric' : 'Intermediate'} record` : 'Choose the exam level first'}</Button>
                <Button variant="secondary" onClick={scan}><Icon name="refresh" size={16} />Scan again</Button>
                <Button variant="ghost" onClick={remove}>Discard</Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <input ref={pickRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />

      {zoom && url && (
        <div className="overlay zoom-overlay" role="dialog" aria-modal="true" aria-label="Original DMC" onClick={() => setZoom(false)}>
          <img src={url} alt="Original DMC, full size" />
          <button type="button" className="zoom-close" aria-label="Close"><Icon name="close" size={22} /></button>
        </div>
      )}
    </section>
  );
}
