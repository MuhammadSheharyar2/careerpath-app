// Dev-only lab for comparing DMC image clean-up variants with the real OCR (browser only).
//   const { runLab } = await import('/tests/ocr-lab.js'); console.table(await runLab(['02-blurry-hssc.jpg']));
import { createWorker } from 'tesseract.js';
import * as ip from '../src/lib/imageProc.js';
import { parseDmcWords } from '../src/lib/dmcParse.js';
import { prepareDmcImage } from '../src/lib/scan.js';

const toCanvas = (gray, w, h) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const id = c.getContext('2d').createImageData(w, h);
  for (let i = 0; i < gray.length; i += 1) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = gray[i]; id.data[i * 4 + 3] = 255; }
  c.getContext('2d').putImageData(id, 0, 0); return c;
};
const grayOf = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { gray: ip.toGray(d.data, c.width, c.height), w: c.width, h: c.height }; };
const scale = (c, f) => { const o = document.createElement('canvas'); o.width = Math.round(c.width * f); o.height = Math.round(c.height * f); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; };

export const LAB_VARIANTS = {
  current: (prep) => prep.variants[0].canvas,
  sharp15: (prep, o) => { const g = grayOf(o); return toCanvas(ip.sharpen(ip.stretch(g.gray), g.w, g.h, 1.5), g.w, g.h); },
  sharp2x: (prep, o) => { const g = grayOf(o); let s = ip.sharpen(ip.stretch(g.gray), g.w, g.h, 1.2); s = ip.sharpen(s, g.w, g.h, 1.2); return toCanvas(s, g.w, g.h); },
  up15_sharp15: (prep, o) => { const c = scale(o, 1.5); const g = grayOf(c); return toCanvas(ip.sharpen(ip.stretch(g.gray), g.w, g.h, 1.5), g.w, g.h); },
  up15_sharp2x_bw: (prep, o) => { const c = scale(o, 1.5); const g = grayOf(c); let s = ip.sharpen(ip.stretch(g.gray), g.w, g.h, 1.2); s = ip.sharpen(s, g.w, g.h, 1.2); return toCanvas(ip.adaptiveThreshold(s, g.w, g.h, { t: 0.1 }), g.w, g.h); },
};

export async function runLab(files, variants = Object.keys(LAB_VARIANTS), psms = ['11', '6'], onRow) {
  const truth = await fetch('/tests/fixtures/dmc/truth.json').then((r) => r.json());
  const worker = await createWorker('eng', 1, { workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr', gzip: true, workerBlobURL: false });
  const rows = [];
  try {
    for (const file of files) {
      const t = truth.find((x) => x.file === file);
      const prep = await prepareDmcImage(await fetch(`/tests/fixtures/dmc/${file}`).then((r) => r.blob()));
      const orig = prep.variants.find((v) => v.key === 'original').canvas;
      for (const k of variants) {
        const canvas = LAB_VARIANTS[k](prep, orig);
        for (const psm of psms) {
          await worker.setParameters({ tessedit_pageseg_mode: psm, preserve_interword_spaces: '1', user_defined_dpi: '300' });
          const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
          const words = (data.words?.length ? data.words : (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))))
            .map((w) => ({ text: w.text, conf: w.confidence, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }));
          const p = parseDmcWords(words);
          const correct = t.subjects.filter((s) => { const g = p.subjects.find((x) => x.name === s.name); return g && g.obtained === s.obtained && g.total === s.total; }).length;
          const row = { file, variant: k, psm, size: `${canvas.width}x${canvas.height}`, correct: `${correct}/${t.subjects.length}`, found: p.subjects.length, total: `${p.total_obtained}/${p.total_max}` };
          rows.push(row); onRow?.(row);
        }
      }
    }
  } finally { await worker.terminate(); }
  return rows;
}
