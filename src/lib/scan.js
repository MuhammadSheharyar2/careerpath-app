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
      i.onerror = () => reject(new Error('This file is not a photo. Use a JPG/PNG image or a PDF.'));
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

async function readWithOCR(kind, photo, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => m.status === 'recognizing text' && onProgress?.(Math.round(m.progress * 100)),
  });
  try {
    // mode 4 suits tables (DMC, results); mode 3 suits normal pages (CV)
    await worker.setParameters({ tessedit_pageseg_mode: kind === 'cv' ? '3' : '4', preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(photo.dataUrl);
    return { source: 'ocr', ...PARSERS[kind](data.text) };
  } finally {
    await worker.terminate();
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
  return readWithOCR(kind, doc, onProgress);
}

export const readDmc = (file, onProgress) => scanDocument('dmc', file, onProgress);
