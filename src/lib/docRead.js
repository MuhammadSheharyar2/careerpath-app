// Reads uploaded documents on the device: PDF (text layer, or page images for OCR), Word .docx / .doc, and images.
// The file type is checked from the file's own bytes, not its name. Nothing is uploaded or stored.

export const MAX_DOC_BYTES = 15 * 1024 * 1024;
export const ACCEPT_DOCS = 'image/jpeg,image/png,image/webp,application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const KIND_LABEL = { pdf: 'PDF', docx: 'Word document (.docx)', doc: 'Word document (.doc)', jpeg: 'JPG image', png: 'PNG image', webp: 'WebP image' };
export const kindLabel = (k) => KIND_LABEL[k] || 'file';
export const isImageKind = (k) => k === 'jpeg' || k === 'png' || k === 'webp';

/** 'pdf' | 'docx' | 'doc' | 'jpeg' | 'png' | 'webp'. Throws a clear message for anything else or a damaged file. */
export async function detectKind(file) {
  if (!file || !file.size) throw new Error('This file is empty. Please choose the file again.');
  if (file.size > MAX_DOC_BYTES) throw new Error('This file is larger than 15 MB. Please choose a smaller file.');
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const at = (i, ...b) => b.every((x, j) => head[i + j] === x);
  if (at(0, 0x25, 0x50, 0x44, 0x46)) return 'pdf'; // %PDF
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'webp';
  if (at(0, 0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return 'doc'; // old Word (OLE)
  if (at(0, 0x50, 0x4b, 0x03, 0x04)) {
    const names = zipNames(new Uint8Array(await file.arrayBuffer()));
    if (names.includes('word/document.xml')) return 'docx';
    if (!names.length) throw new Error('This Word file is damaged or incomplete. Save it again from Word, or upload it as PDF.');
    throw new Error('This ZIP-type file is not a Word document. Upload a PDF, Word (.doc/.docx) or a photo.');
  }
  if (at(0, 0x00, 0x00, 0x00) && at(4, 0x66, 0x74, 0x79, 0x70)) throw new Error('HEIC/HEIF photos cannot be opened here. Take the photo with the camera button, or save it as JPG.');
  throw new Error('This file type is not supported, or the file is damaged. Upload a PDF, Word (.doc/.docx), JPG, PNG or WebP file.');
}

// ---------------------------------------------------------------- minimal ZIP reader (for .docx)
function eocd(buf) {
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i -= 1) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) return i;
  }
  return -1;
}
function zipEntries(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const e = eocd(buf);
  if (e < 0) throw new Error('This Word file is damaged (it could not be opened).');
  const count = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const out = [];
  for (let i = 0; i < count && p + 46 <= buf.length; i += 1) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const size = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true); const extra = dv.getUint16(p + 30, true); const comment = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
    out.push({ name, method, size, local });
    p += 46 + nameLen + extra + comment;
  }
  return out;
}
const zipNames = (buf) => { try { return zipEntries(buf).map((x) => x.name); } catch { return []; } };
async function zipRead(buf, name) {
  const ent = zipEntries(buf).find((x) => x.name === name);
  if (!ent) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const start = ent.local + 30 + dv.getUint16(ent.local + 26, true) + dv.getUint16(ent.local + 28, true);
  const data = buf.subarray(start, start + ent.size);
  if (ent.method === 0) return new TextDecoder().decode(data);
  if (ent.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('This Word file cannot be opened on this device. Save it as PDF and upload that instead.');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

// ---------------------------------------------------------------- Word .docx
/** Returns { blocks: [{ type:'p', text } | { type:'table', rows:[[cell text]] }], text } in document order. */
export async function readDocx(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const xml = await zipRead(buf, 'word/document.xml');
  if (!xml) throw new Error('This Word file has no readable text.');
  let doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) {
    // some generators write a bare "&" (Word tolerates it): escape it and try again
    doc = new DOMParser().parseFromString(xml.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/gi, '&amp;'), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('This Word file is damaged (its text could not be read). Save it again from Word, or upload it as PDF.');
  }
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, tag) => [...el.childNodes].filter((n) => n.namespaceURI === W && n.localName === tag);
  const paraText = (p) => {
    let t = '';
    const walk = (n) => {
      for (const c of n.childNodes) {
        if (c.namespaceURI !== W) continue;
        if (c.localName === 't') t += c.textContent;
        else if (c.localName === 'tab') t += '\t';
        else if (c.localName === 'br' || c.localName === 'cr') t += '\n';
        else if (c.localName !== 'pPr' && c.localName !== 'rPr') walk(c);
      }
    };
    walk(p);
    const bullet = p.getElementsByTagNameNS(W, 'numPr').length ? '• ' : '';
    // damaged characters (U+FFFD) usually stood for a separator "•" between list items or a dash
    return bullet + t.replace(/\s{2,}\uFFFD\s{2,}/g, '  |  ').replace(/\s*\uFFFD\s*/g, ' – ');
  };
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  const blocks = [];
  const visit = (el) => {
    for (const c of el.childNodes) {
      if (c.namespaceURI !== W) continue;
      if (c.localName === 'p') blocks.push({ type: 'p', text: paraText(c) });
      else if (c.localName === 'tbl') {
        const cellLines = kids(c, 'tr').map((tr) => kids(tr, 'tc').map((tc) => kids(tc, 'p').map(paraText).map((x) => x.trim()).filter(Boolean)));
        const rows = cellLines.map((r) => r.map((lines) => lines.join(' ').replace(/\s+/g, ' ').trim()));
        blocks.push({ type: 'table', rows, cellLines });
      } else if (c.localName === 'sdt' || c.localName === 'sdtContent') visit(c);
    }
  };
  if (body) visit(body);
  // as text: a row's first lines side by side, then each further paragraph of a cell on its own line
  const rowText = (cells) => [cells.map((l) => l[0] || '').filter(Boolean).join('\t'), ...cells.flatMap((l) => l.slice(1))].join('\n');
  const text = blocks.map((b) => (b.type === 'p' ? b.text : b.cellLines.map(rowText).join('\n'))).join('\n');
  return { blocks, text };
}

// ---------------------------------------------------------------- old Word .doc (Word 97–2003)
/** Minimal compound-file (OLE) reader: returns a stream's bytes by name. */
function cfbStreams(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const secSize = 1 << dv.getUint16(30, true); const miniSize = 1 << dv.getUint16(32, true);
  const dirStart = dv.getUint32(48, true); const cutoff = dv.getUint32(56, true);
  const miniFatStart = dv.getUint32(60, true); const difatStart = dv.getUint32(68, true);
  const off = (sec) => (sec + 1) * secSize;
  const fatSecs = [];
  for (let i = 0; i < 109; i += 1) { const v = dv.getUint32(76 + i * 4, true); if (v < 0xfffffffa) fatSecs.push(v); }
  for (let d = difatStart, guard = 0; d < 0xfffffffa && guard < 1000; guard += 1) {
    for (let i = 0; i < secSize / 4 - 1; i += 1) { const v = dv.getUint32(off(d) + i * 4, true); if (v < 0xfffffffa) fatSecs.push(v); }
    d = dv.getUint32(off(d) + secSize - 4, true);
  }
  const fat = (n) => { const per = secSize / 4; return dv.getUint32(off(fatSecs[Math.floor(n / per)]) + (n % per) * 4, true); };
  const chain = (start) => { const out = []; for (let s = start, g = 0; s < 0xfffffffa && g < 1e6; g += 1) { out.push(s); s = fat(s); } return out; };
  const readChain = (start, size) => {
    const out = new Uint8Array(size); let o = 0;
    for (const s of chain(start)) { const n = Math.min(secSize, size - o); if (n <= 0) break; out.set(b.subarray(off(s), off(s) + n), o); o += n; }
    return out;
  };
  const dirBytes = (() => { const secs = chain(dirStart); const out = new Uint8Array(secs.length * secSize); secs.forEach((x, i) => out.set(b.subarray(off(x), off(x) + secSize), i * secSize)); return out; })();
  const entries = [];
  for (let i = 0; i + 128 <= dirBytes.length; i += 128) {
    const e = new DataView(dirBytes.buffer, dirBytes.byteOffset + i, 128);
    const len = e.getUint16(64, true); if (!len) continue;
    let name = ''; for (let j = 0; j < len / 2 - 1; j += 1) name += String.fromCharCode(e.getUint16(j * 2, true));
    entries.push({ name, type: e.getUint8(66), start: e.getUint32(116, true), size: e.getUint32(120, true) });
  }
  const root = entries.find((e) => e.type === 5);
  let mini = null; let miniFat = null;
  return (name) => {
    const e = entries.find((x) => x.name === name);
    if (!e) return null;
    if (e.size >= cutoff) return readChain(e.start, e.size);
    if (!mini) { mini = readChain(root.start, root.size); const mf = chain(miniFatStart); miniFat = new DataView(readChain(miniFatStart, mf.length * secSize).buffer); }
    const out = new Uint8Array(e.size); let o = 0;
    for (let s = e.start, g = 0; s < 0xfffffffa && o < e.size && g < 1e6; g += 1) {
      const n = Math.min(miniSize, e.size - o); out.set(mini.subarray(s * miniSize, s * miniSize + n), o); o += n; s = miniFat.getUint32(s * 4, true);
    }
    return out;
  };
}

/** Text of a Word 97–2003 file from its piece table. Table cells end with char 7 (become tabs; row end = new line). */
function docPieceText(b) {
  const stream = cfbStreams(b);
  const wd = stream('WordDocument');
  if (!wd) throw new Error('not a Word file');
  const w = new DataView(wd.buffer, wd.byteOffset, wd.byteLength);
  const table = stream((w.getUint16(10, true) & 0x0200) ? '1Table' : '0Table');
  const fcClx = w.getUint32(0x1a2, true); const lcbClx = w.getUint32(0x1a6, true);
  const t = new DataView(table.buffer, table.byteOffset, table.byteLength);
  let p = fcClx;
  while (p < fcClx + lcbClx && t.getUint8(p) === 1) p += 3 + t.getUint16(p + 1, true); // skip Prc
  if (t.getUint8(p) !== 2) throw new Error('no piece table');
  const lcb = t.getUint32(p + 1, true); const base = p + 5;
  const n = (lcb - 4) / 12;
  const cp = (i) => t.getUint32(base + i * 4, true);
  const cp1252 = new TextDecoder('windows-1252');
  let text = '';
  for (let i = 0; i < n; i += 1) {
    const raw = t.getUint32(base + (n + 1) * 4 + i * 8 + 2, true);
    const chars = cp(i + 1) - cp(i);
    if (raw & 0x40000000) { const fc = (raw & ~0x40000000) / 2; text += cp1252.decode(wd.subarray(fc, fc + chars)); }
    else { let s = ''; for (let j = 0; j < chars; j += 1) s += String.fromCharCode(w.getUint16(raw + j * 2, true)); text += s; }
  }
  return text
    .replace(/\x13[^\x14\x15]*\x14/g, '').replace(/[\x13\x14\x15]/g, '') // field codes: keep only the shown result
    .replace(/\x07\r?\x07/g, '\n').replace(/\x07/g, '\t').replace(/[\r\x0b\x0c]/g, '\n')
    .replace(/[\x00-\x08\x0e-\x1f]/g, '');
}

/** Reads an old binary .doc. Uses the Word piece table; falls back to pulling plain text runs out of the file. */
export async function readDoc(file) {
  const b = new Uint8Array(await file.arrayBuffer());
  let text = '';
  try { text = docPieceText(b); } catch { /* fall back below */ }
  if (text.replace(/[^A-Za-z]/g, '').length < 20) {
    const latin = new TextDecoder('windows-1252').decode(b).replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]+/g, '\n');
    text = latin.split('\n').filter((l) => l.replace(/[^A-Za-z]/g, '').length >= 4).join('\n');
  }
  text = text.replace(/\n{3,}/g, '\n\n');
  if (text.replace(/[^A-Za-z]/g, '').length < 20) throw new Error('No readable text was found in this .doc file. Save it as PDF or .docx and upload that instead.');
  return { text };
}

// ---------------------------------------------------------------- PDF
let pdfjsPromise;
async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([lib, worker]) => {
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      return lib;
    });
  }
  return pdfjsPromise;
}

/** Opens a PDF. Returns { pages, page(n) → { text, words, hasText }, render(n, scale) → canvas, close() }. */
export async function openPdf(file) {
  const lib = await pdfjs();
  let pdf;
  try {
    pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  } catch (e) {
    if (/password/i.test(e?.name || e?.message || '')) throw new Error('This PDF is password-protected. Remove the password and upload it again.');
    throw new Error('This PDF is damaged or cannot be opened.');
  }
  const cache = new Map();
  return {
    pages: pdf.numPages,
    async page(n) {
      if (cache.has(n)) return cache.get(n);
      const pg = await pdf.getPage(n);
      const vp = pg.getViewport({ scale: 1 });
      const tc = await pg.getTextContent();
      let text = ''; const words = [];
      for (const it of tc.items) {
        if (!('str' in it)) continue;
        text += it.str + (it.hasEOL ? '\n' : '');
        const s = it.str;
        if (!s.trim()) continue;
        const h = Math.abs(it.transform[3]) || it.height || 10;
        const x = it.transform[4]; const yTop = vp.height - it.transform[5] - h;
        const per = (it.width || s.length * h * 0.5) / Math.max(1, s.length);
        // split the text run into words with estimated positions, so the table parser can use columns
        for (const m of s.matchAll(/\S+/g)) {
          words.push({ text: m[0], x0: x + m.index * per, x1: x + (m.index + m[0].length) * per, y0: yTop, y1: yTop + h, conf: 99 });
        }
      }
      // reading order by position (top to bottom, left to right) — some PDFs store text out of order
      const rowsByY = [];
      for (const w of [...words].sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
        const row = rowsByY.find((r) => Math.abs(r.y - w.y0) < Math.max(3, (w.y1 - w.y0) * 0.5));
        if (row) row.words.push(w); else rowsByY.push({ y: w.y0, words: [w] });
      }
      const layoutText = rowsByY.sort((a, b) => a.y - b.y).map((r) => r.words.sort((a, b) => a.x0 - b.x0).map((w) => w.text).join(' ')).join('\n');
      const res = { text, layoutText, words, hasText: text.replace(/\s/g, '').length >= 40 };
      cache.set(n, res);
      return res;
    },
    async render(n, scale = 0) {
      const pg = await pdf.getPage(n);
      // scanned pages: render about 2600 px wide so small print stays readable for OCR
      const vp = pg.getViewport({ scale: scale || Math.min(4.5, 2600 / pg.getViewport({ scale: 1 }).width) });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await pg.render({ canvasContext: ctx, viewport: vp }).promise;
      return trimMargins(c);
    },
    close() { pdf.destroy?.(); },
  };
}

/** Crops plain white page margins around a scanned photo (OCR misses small print when the photo floats on a big white page). */
function trimMargins(c) {
  const { width: w, height: h } = c;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w; let y0 = h; let x1 = 0; let y1 = 0;
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      const i = (y * w + x) * 4;
      if (d[i] + d[i + 1] + d[i + 2] < 600) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 <= x0 || y1 <= y0) return c;
  const pad = 2;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad); y1 = Math.min(h, y1 + pad);
  if ((x1 - x0) * (y1 - y0) > w * h * 0.85) return c; // already fills the page
  const k = document.createElement('canvas'); k.width = x1 - x0; k.height = y1 - y0;
  k.getContext('2d').drawImage(c, x0, y0, k.width, k.height, 0, 0, k.width, k.height);
  return k;
}

export const canvasToBlob = (c) => new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not prepare the page image.'))), 'image/png'));

// ---------------------------------------------------------------- tables → positioned words (for the DMC table parser)
/** Turns table rows (and free text lines) into words with column positions, as if read from a page. */
export function rowsToWords(rows) {
  const words = [];
  const CH = 9; const GAP = 40; const ROW = 40;
  // each column is as wide as its longest cell, so long subject names never reach the marks columns
  const widths = [];
  rows.forEach((cells) => cells.forEach((cell, c) => { widths[c] = Math.max(widths[c] || 0, String(cell || '').length * CH); }));
  const starts = widths.reduce((acc, w, i) => { acc.push(i ? acc[i - 1] + widths[i - 1] + GAP : 0); return acc; }, []);
  rows.forEach((cells, r) => {
    cells.forEach((cell, c) => {
      const s = String(cell || '');
      for (const m of s.matchAll(/\S+/g)) {
        const x0 = starts[c] + m.index * CH;
        words.push({ text: m[0], x0, x1: x0 + m[0].length * CH, y0: r * ROW, y1: r * ROW + 20, conf: 99 });
      }
    });
  });
  return words;
}
/** Splits plain text into "cells" on tabs or 2+ spaces, one row per line. */
export const textToRows = (text) => String(text || '').split('\n').map((l) => l.split(/\t|\s{2,}/).map((x) => x.trim()).filter(Boolean)).filter((r) => r.length);
