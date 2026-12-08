// Reading marks from a DMC photo.
// 1st choice: Claude vision via our /api/read-dmc server function (accurate).
// Fallback: free OCR that runs on the device (Tesseract.js) when the AI isn't set up.
import { supabase, isNative } from './supabase';
import { parseOcrText } from './dmcParse';

const API = isNative ? `${import.meta.env.VITE_SITE_URL || ''}/api/read-dmc` : '/api/read-dmc';

// Shrink the photo (max 1600px, JPEG) so it uploads fast and stays under size limits
export async function compressImage(file, maxSide = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('This file is not an image.'));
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

async function readWithAI(photo) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
    body: JSON.stringify({ image: photo.base64, media_type: photo.mediaType }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 503 || res.status === 404) return null; // AI not set up -> use free OCR
  if (!res.ok) throw new Error(body.error || 'Could not read the photo.');
  return body;
}

// ---- free on-device OCR fallback ----
async function readWithOCR(photo, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => m.status === 'recognizing text' && onProgress?.(Math.round(m.progress * 100)),
  });
  try {
    // Page mode 4 ("single column of text") reads marks tables far better than the default
    await worker.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(photo.dataUrl);
    return { source: 'ocr', ...parseOcrText(data.text) };
  } finally {
    await worker.terminate();
  }
}

export async function readDmc(file, onProgress) {
  const photo = await compressImage(file);
  const ai = await readWithAI(photo).catch((e) => {
    if (e instanceof TypeError) return null; // offline / server unreachable -> try on-device OCR
    throw e;
  });
  if (ai) return ai;
  return readWithOCR(photo, onProgress);
}
