// Reading documents (DMC, CV, old test results) from a photo or PDF.
// 1st choice: Claude vision via our /api/scan server function (only when ANTHROPIC_API_KEY is set on the server).
// Otherwise: free OCR on the device (Tesseract.js) with photo clean-up (see imageProc.js) and a
// position-based DMC parser (see dmcParse.js) that never invents marks.
import { supabase, isNative } from './supabase';
import { parseCvText, parseTestText } from './scanParse';
import { parseDmcWords, resultScore, linesFromWords } from './dmcParse';
import {
  toGray, photoStats, blurScore, stretch, sharpen, adaptiveThreshold, estimateSkew, looksSideways, findPaper, assessQuality,
} from './imageProc';

const API = isNative ? `${import.meta.env.VITE_SITE_URL || ''}/api/scan` : '/api/scan';
const MAX_PDF = 4 * 1024 * 1024;

// ---------------------------------------------------------------- canvas helpers
const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const i = new Image();
  i.onload = () => resolve({ img: i, url });
  i.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image format cannot be opened (for example HEIC). Use the camera button, or a JPG/PNG image.')); };
  i.src = url;
});

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

function drawScaled(src, maxSide, minWidth = 0) {
  const sw = src.width; const sh = src.height;
  let scale = Math.min(1, maxSide / Math.max(sw, sh));
  if (minWidth && sw * scale < minWidth) scale = Math.min(2.5, minWidth / sw); // upscale small images for OCR
  const c = canvasOf(sw * scale, sh * scale);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

const grayOf = (c) => ({ gray: toGray(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height), w: c.width, h: c.height });

function grayToCanvas(gray, w, h) {
  const c = canvasOf(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let i = 0, j = 0; j < gray.length; i += 4, j += 1) { img.data[i] = gray[j]; img.data[i + 1] = gray[j]; img.data[i + 2] = gray[j]; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Rotate by any angle on a white background (degrees, clockwise)
function rotate(src, deg) {
  if (!deg) return src;
  const r = (deg * Math.PI) / 180;
  const w = Math.abs(src.width * Math.cos(r)) + Math.abs(src.height * Math.sin(r));
  const h = Math.abs(src.width * Math.sin(r)) + Math.abs(src.height * Math.cos(r));
  const c = canvasOf(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(r);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

function crop(src, box) {
  if (!box) return src;
  const c = canvasOf(box.w, box.h);
  c.getContext('2d').drawImage(src, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return c;
}

// ---------------------------------------------------------------- photo analysis + clean-up
/**
 * Looks at the photo once (on a ~1000 px copy): quality, page position, sideways or tilted.
 * Then builds the versions the OCR will try. The original file is never changed.
 */
export async function prepareDmcImage(file) {
  const { img, url } = await loadImage(file);
  try {
    const small = drawScaled(img, 1000);
    const { gray, w, h } = grayOf(small);
    const stats = photoStats(gray, w, h);
    const blur = blurScore(gray, w, h);
    const quality = { ...assessQuality({ ...stats, blur, width: img.naturalWidth, height: img.naturalHeight }), blur: Math.round(blur), width: img.naturalWidth, height: img.naturalHeight };

    // page boundary (scaled back to the full image later)
    const paper = findPaper(gray, w, h);
    const bin = adaptiveThreshold(gray, w, h);
    const sideways = looksSideways(bin, w, h);
    // skew is measured after turning a sideways page upright
    let skew = 0;
    {
      const upright = sideways ? rotate(grayToCanvas(bin, w, h), 90) : null;
      if (upright) { const u = grayOf(upright); skew = estimateSkew(u.gray.map((v) => (v < 128 ? 0 : 255)), u.w, u.h); } else skew = estimateSkew(bin, w, h);
    }

    // working copy: crop to the page, turn upright, straighten
    const full = drawScaled(img, 2400);
    const k = full.width / w;
    const box = paper ? { x: paper.x * k, y: paper.y * k, w: paper.w * k, h: paper.h * k } : null;
    let base = crop(full, box);
    if (sideways) base = rotate(base, 90);
    if (Math.abs(skew) >= 0.4) base = rotate(base, -skew);
    base = drawScaled(base, 2600, 1700);

    const g = grayOf(base);
    const enhanced = sharpen(stretch(g.gray), g.w, g.h, 0.7);
    const variants = [
      { key: 'enhanced', label: 'Greyscale, contrast and sharpening', canvas: grayToCanvas(enhanced, g.w, g.h) },
      { key: 'bw', label: 'Shadow removal (adaptive black & white)', canvas: grayToCanvas(adaptiveThreshold(stretch(g.gray), g.w, g.h), g.w, g.h) },
      { key: 'original', label: 'Original colours (straightened)', canvas: base },
    ];
    return { quality, geometry: { cropped: Boolean(box), sideways, skew }, variants };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------------------------------------------------------------- AI (server) reading
async function compressForUpload(file, maxSide = 1600) {
  const { img, url } = await loadImage(file);
  try {
    const c = drawScaled(img, maxSide);
    const dataUrl = c.toDataURL('image/jpeg', 0.88);
    return { base64: dataUrl.split(',')[1], mediaType: 'image/jpeg' };
  } finally { URL.revokeObjectURL(url); }
}

const readPdf = (file) => new Promise((resolve, reject) => {
  if (file.size > MAX_PDF) { reject(new Error('This PDF is too large (max 4 MB).')); return; }
  const r = new FileReader();
  r.onload = () => resolve({ base64: String(r.result).split(',')[1], mediaType: 'application/pdf' });
  r.onerror = () => reject(new Error('Could not open this PDF.'));
  r.readAsDataURL(file);
});

async function readWithAI(kind, doc) {
  const { data } = await supabase.auth.getSession();
  let res;
  try {
    res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify({ kind, file: doc.base64, media_type: doc.mediaType }),
    });
  } catch { return null; } // offline / server unreachable -> on-device OCR
  const body = await res.json().catch(() => ({}));
  if (res.status === 503 || res.status === 404) return null; // AI not set up -> on-device OCR
  if (!res.ok) throw new Error(body.error || 'Could not read the file.');
  return body;
}

// ---------------------------------------------------------------- on-device OCR
const OCR_BASE = `${window.location.origin}/ocr`;
const OCR_TIME_LIMIT = 180_000;

async function makeWorker(onProgress, span) {
  const { createWorker } = await import('tesseract.js');
  return createWorker('eng', 1, {
    workerPath: `${OCR_BASE}/worker.min.js`,
    corePath: OCR_BASE,
    langPath: OCR_BASE,
    gzip: true,
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text') span.current?.(m.progress);
      else if (/loading|initializ/.test(m.status)) onProgress?.(8 + Math.round(m.progress * 7), 'Starting the on-device reader…');
    },
    errorHandler: () => {},
  });
}

// Tesseract's nested blocks -> flat word list with confidence and position
const wordsOf = (data) => (data.words?.length ? data.words : (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))))
  .map((w) => ({ text: w.text, conf: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }));

async function ocrWords(worker, canvas, psm) {
  await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1', user_defined_dpi: '300' });
  const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
  return wordsOf(data);
}

// A result is "strong" when the subjects add up to the printed total, or every row read cleanly
const strong = (r) => r.subjects.length >= 4 && (
  (r.total_obtained !== null && r.subjects.reduce((a, s) => a + (s.obtained ?? 0), 0) === r.total_obtained)
  || r.subjects.every((s) => !s.needsCheck)
);

/**
 * Reads a DMC photo on the device. Tries the cleaned-up versions in turn, stops early on a strong result,
 * and returns the best one with what was tried.
 */
export async function readDmcOnDevice(file, onProgress) {
  onProgress?.(3, 'Checking photo quality…');
  const prep = await prepareDmcImage(file);
  onProgress?.(8, prep.geometry.sideways || Math.abs(prep.geometry.skew) >= 0.4 ? 'Straightening the page…' : 'Cleaning up the photo…');
  const span = { current: null };
  const worker = await makeWorker(onProgress, span);
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Scanning is taking too long on this device. Try a smaller, clearer photo of just the marks table, or enter the marks manually.')), OCR_TIME_LIMIT);
  });
  const attempts = [];
  const run = async () => {
    const plan = [...prep.variants];
    for (let i = 0; i < plan.length; i += 1) {
      const v = plan[i];
      const lo = 15 + Math.round((i / plan.length) * 80); const hi = 15 + Math.round(((i + 1) / plan.length) * 80);
      span.current = (p) => onProgress?.(lo + Math.round(p * (hi - lo)), `Reading the marks (${v.label.toLowerCase()})… ${Math.round(p * 100)}%`);
      const words = await ocrWords(worker, v.canvas, v.key === 'bw' ? '6' : '11');
      const parsed = parseDmcWords(words);
      attempts.push({ key: v.key, label: v.label, score: resultScore(parsed), parsed, avgConf: words.length ? Math.round(words.reduce((a, w) => a + (w.conf || 0), 0) / words.length) : 0 });
      if (strong(parsed)) break;
      // nothing readable at all on the first two tries: the page may be upside down
      if (i === 1 && attempts.every((a) => a.parsed.subjects.length === 0) && !plan.some((p) => p.key === 'flipped')) {
        plan.push({ key: 'flipped', label: 'Turned upside down', canvas: rotate(prep.variants[0].canvas, 180) });
      }
    }
  };
  try {
    await Promise.race([run(), timeout]);
  } finally {
    clearTimeout(timer);
    worker.terminate().catch(() => {});
  }
  if (import.meta.env.DEV) window.__dmcDebug = attempts; // dev only: inspect every variant's parse
  const best = attempts.reduce((a, b) => (b.score > a.score ? b : a), attempts[0]);
  onProgress?.(100, 'Done');
  return {
    source: 'ocr',
    ...best.parsed,
    // a blurry photo: every row must be checked by hand
    subjects: prep.quality.blurry ? best.parsed.subjects.map((s) => ({ ...s, needsCheck: true })) : best.parsed.subjects,
    quality: prep.quality,
    geometry: prep.geometry,
    variant: best.label,
    attempts: attempts.map(({ key, label, score, avgConf, parsed }) => ({ key, label, score: Math.round(score * 10) / 10, avgConf, subjects: parsed.subjects.length })),
    rawText: best.parsed.text.slice(0, 3000),
  };
}

// AI results use the same shape as on-device results. The AI gives no real confidence score,
// so rows are marked "unknown" confidence and still need the student's confirmation.
function fromAI(r) {
  return {
    source: 'ai',
    is_marks_certificate: r.is_marks_certificate,
    level: r.level,
    details: r.details || {},
    subjects: (r.subjects || []).map((s) => ({
      name: s.name, obtained: s.obtained ?? null, total: s.total ?? null, conf: null, confidence: 'unknown',
      needsCheck: !s.legible || s.obtained === null || s.total === null, note: s.legible ? '' : 'The AI could not read this clearly.',
    })),
    total_obtained: r.total_obtained ?? null,
    total_max: r.total_max ?? null,
    total_confidence: 'unknown',
    rawText: '',
  };
}

/** Reads a DMC: AI first (if switched on), otherwise on-device OCR. Never saves anything. */
export async function readDmc(file, onProgress) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (isPdf) {
    onProgress?.(20, 'Sending the PDF to the AI reader…');
    const ai = await readWithAI('dmc', await readPdf(file));
    if (!ai) throw new Error('PDFs can only be read by the AI reader, which is not switched on. Upload a photo or screenshot of the DMC instead, or enter the marks manually.');
    return fromAI(ai);
  }
  onProgress?.(2, 'Preparing the photo…');
  const ai = await readWithAI('dmc', await compressForUpload(file));
  if (ai) {
    const prep = await prepareDmcImage(file).catch(() => null);
    return { ...fromAI(ai), quality: prep?.quality };
  }
  try {
    return await readDmcOnDevice(file, onProgress);
  } catch (e) {
    if (/too long/.test(e.message || '')) throw e;
    throw new Error(`The scanner could not read this image (${e.message || 'unknown error'}). Try another photo, or enter the marks manually.`);
  }
}

// ---------------------------------------------------------------- CV and test results (unchanged behaviour)
async function readTextOnDevice(kind, file, onProgress) {
  const { img, url } = await loadImage(file);
  let canvas;
  try { canvas = drawScaled(img, 2200, 1400); } finally { URL.revokeObjectURL(url); }
  const span = { current: (p) => onProgress?.(15 + Math.round(p * 85), `Reading the photo… ${Math.round(p * 100)}%`) };
  const worker = await makeWorker(onProgress, span);
  try {
    await worker.setParameters({ tessedit_pageseg_mode: kind === 'cv' ? '3' : '11', preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(canvas, {}, { text: true, blocks: kind !== 'cv' });
    // result cards are tables: rebuild rows from word positions so each test stays on one line
    const text = kind === 'cv' ? data.text : linesFromWords(wordsOf(data)).map((l) => l.text).join('\n');
    const parsed = kind === 'cv' ? parseCvText(text) : parseTestText(text);
    return { source: 'ocr', rawText: text.slice(0, 2000), ...parsed };
  } finally { worker.terminate().catch(() => {}); }
}

/** kind: 'dmc' | 'cv' | 'test'. */
export async function scanDocument(kind, file, onProgress) {
  if (kind === 'dmc') return readDmc(file, onProgress);
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  const doc = isPdf ? await readPdf(file) : await compressForUpload(file);
  const ai = await readWithAI(kind, doc);
  if (ai) return ai;
  if (isPdf) throw new Error('PDF reading needs the AI scanner, which is not switched on yet. Upload a photo or screenshot instead, or type the details below.');
  try {
    return await readTextOnDevice(kind, file, onProgress);
  } catch (e) {
    throw new Error(`The scanner could not start on this device (${e.message || 'unknown error'}). Check your internet connection and try again, or type the details below.`);
  }
}
