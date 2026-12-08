// Reading documents (DMC, CV, old test results) from a photo or PDF.
// 1st choice: Claude vision via our /api/scan server function (accurate).
// Fallback: free OCR on the device (Tesseract.js) when the AI isn't set up (photos only).
import { supabase, isNative } from './supabase';
import { parseDmcText, parseCvText, parseTestText } from './scanParse';

const API = isNative ? `${import.meta.env.VITE_SITE_URL || ''}/api/scan` : '/api/scan';
const PARSERS = { dmc: parseDmcText, cv: parseCvText, test: parseTestText };
const MAX_PDF = 4 * 1024 * 1024;

// Shrink photos (max 1600px, JPEG) so they upload fast and stay under size limits
async function compressImage(file, maxSide = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('This photo format cannot be opened (for example HEIC). Take the photo again with the Take Photo button, or use a JPG/PNG image.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    return { dataUrl, base64: dataUrl.split(',')[1], mediaType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(url);
  }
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
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
    body: JSON.stringify({ kind, file: doc.base64, media_type: doc.mediaType }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 503 || res.status === 404) return null; // AI not set up -> free OCR
  if (!res.ok) throw new Error(body.error || 'Could not read the file.');
  return body;
}

// Make a phone photo easier for OCR: enlarge to ~2000px wide, grey, stretch contrast
async function prepareForOcr(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });
  const scale = Math.min(2.5, Math.max(1, 2000 / img.width));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = px.data;
  const hist = new Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = g;
    hist[g] += 1;
  }
  // ignore the darkest/brightest 1% when stretching contrast
  const total = d.length / 4;
  let lo = 0; let hi = 255; let acc = 0;
  while (lo < 255 && (acc += hist[lo]) < total * 0.01) lo += 1;
  acc = 0;
  while (hi > 0 && (acc += hist[hi]) < total * 0.01) hi -= 1;
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / range));
    d[i] = v; d[i + 1] = v; d[i + 2] = v;
  }
  ctx.putImageData(px, 0, 0);
  return canvas.toDataURL('image/png');
}

// Rebuild table rows from word positions, so "English 200 68 71 139" stays on one line
// even when the photo is tilted or the OCR reads the table column by column.
function rowsFromWords(data) {
  const words = (data.words || (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))))
    .filter((w) => w.text.trim())
    .map((w) => ({ t: w.text, x: w.bbox.x0, y: (w.bbox.y0 + w.bbox.y1) / 2, h: w.bbox.y1 - w.bbox.y0 }))
    .sort((a, b) => a.y - b.y);
  const lines = [];
  for (const w of words) {
    const line = lines.find((l) => Math.abs(l.y - w.y) < Math.max(8, w.h * 0.6));
    if (line) { line.w.push(w); line.y = (line.y * (line.w.length - 1) + w.y) / line.w.length; } else lines.push({ y: w.y, w: [w] });
  }
  return lines.sort((a, b) => a.y - b.y).map((l) => l.w.sort((a, b) => a.x - b.x).map((w) => w.t).join(' ')).join('\n');
}

const found = (r) => (r.subjects?.length || 0) + (r.tests?.length || 0) + (r.total_obtained ? 1 : 0);

async function ocrOnce(worker, image, psm) {
  await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1' });
  const { data } = await worker.recognize(image, { rotateAuto: true }, { text: true, blocks: true });
  return data;
}

// The OCR engine and English data are bundled with the app (see scripts/copy-ocr.mjs)
const OCR_BASE = `${window.location.origin}/ocr`;
const STAGES = {
  'loading tesseract core': 'Starting the scanner…',
  'initializing tesseract': 'Starting the scanner…',
  'loading language traineddata': 'Loading English reading data…',
  'initializing api': 'Getting ready…',
  'recognizing text': 'Reading the photo…',
};
const OCR_TIME_LIMIT = 150_000;

async function readWithOCR(kind, photo, onProgress) {
  const { createWorker } = await import('tesseract.js');
  onProgress?.(5, 'Starting the scanner…');
  const worker = await createWorker('eng', 1, {
    workerPath: `${OCR_BASE}/worker.min.js`,
    corePath: OCR_BASE,
    langPath: OCR_BASE,
    gzip: true,
    workerBlobURL: false,
    logger: (m) => {
      const label = STAGES[m.status];
      if (!label) return;
      const pct = m.status === 'recognizing text' ? 30 + Math.round(m.progress * 70) : Math.round(5 + m.progress * 25);
      onProgress?.(pct, m.status === 'recognizing text' ? `${label} ${Math.round(m.progress * 100)}%` : label);
    },
    errorHandler: () => {},
  });
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Scanning is taking too long on this phone. Try a smaller, clearer photo of just the marks table, or type the marks below.')), OCR_TIME_LIMIT);
  });
  try {
    return await Promise.race([readWithWorker(kind, photo, worker), timeout]);
  } finally {
    clearTimeout(timer);
    worker.terminate().catch(() => {});
  }
}

async function readWithWorker(kind, photo, worker) {
  {
    if (kind === 'cv') {
      const data = await ocrOnce(worker, photo.dataUrl, '3'); // normal page of text
      return { source: 'ocr', rawText: data.text.slice(0, 2000), ...PARSERS.cv(data.text) };
    }
    // Tables (DMC, result cards): sparse-text mode + rebuild rows from word positions
    let text = rowsFromWords(await ocrOnce(worker, photo.dataUrl, '11'));
    let result = PARSERS[kind](text);
    if (found(result) < 3) {
      // weak result: try again on a cleaned-up (enlarged, high-contrast) copy
      const cleaned = await prepareForOcr(photo.dataUrl).catch(() => null);
      if (cleaned) {
        const text2 = rowsFromWords(await ocrOnce(worker, cleaned, '11'));
        const result2 = PARSERS[kind](text2);
        if (found(result2) > found(result)) { result = result2; text = text2; }
      }
    }
    return { source: 'ocr', rawText: text.slice(0, 2000), ...result };
  }
}

/** kind: 'dmc' | 'cv' | 'test'. Returns the AI result, or the free OCR result for photos. */
export async function scanDocument(kind, file, onProgress) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  const doc = isPdf ? await readPdf(file) : await compressImage(file);
  const ai = await readWithAI(kind, doc).catch((e) => {
    if (e instanceof TypeError) return null; // offline / server unreachable
    throw e;
  });
  if (ai) return ai;
  if (isPdf) throw new Error('PDF reading needs the AI scanner, which is not switched on yet. Upload a photo or screenshot instead, or type the details below.');
  try {
    return await readWithOCR(kind, doc, onProgress);
  } catch (e) {
    if (/too long/.test(e.message || '')) throw e;
    throw new Error(`The scanner could not start on this device (${e.message || 'unknown error'}). Check your internet connection and try again, or type the marks below.`);
  }
}

export const readDmc = (file, onProgress) => scanDocument('dmc', file, onProgress);
