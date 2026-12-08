// Copies the free OCR engine (Tesseract.js) and its English data into public/ocr,
// so the scanner works without downloading anything from outside CDNs:
// the APK carries the files inside the app, the website serves them from Vercel.
// Runs automatically before `npm run dev` and `npm run build`.
import fs from 'fs';
import path from 'path';

const out = 'public/ocr';
fs.mkdirSync(out, { recursive: true });

const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
];

for (const [from, to] of files) {
  const dest = path.join(out, to);
  if (fs.existsSync(dest) && fs.statSync(dest).size === fs.statSync(from).size) continue;
  fs.copyFileSync(from, dest);
}
console.log('OCR files ready in public/ocr');
